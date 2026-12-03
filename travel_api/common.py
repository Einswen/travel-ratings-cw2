"""Validation, JSON serialization and optimistic concurrency helpers."""
from copy import deepcopy
from datetime import datetime
from bson import ObjectId
from flask import current_app, request, abort, jsonify, g
from . import now


def db():
    return current_app.extensions['db']


def jsonable(value):
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, datetime):
        return value.isoformat().replace('+00:00', 'Z')
    if isinstance(value, dict):
        return {k: jsonable(v) for k, v in value.items()}
    if isinstance(value, list):
        return [jsonable(v) for v in value]
    return value


def respond(value, status=200):
    return jsonify(jsonable(value)), status


def respond_etag(value, version, status=200):
    response, _ = respond(value, status)
    response.set_etag(str(version), weak=False)
    if request.method in ('GET', 'HEAD'):
        response.make_conditional(request)
    return response


def check_if_match(item):
    """Apply an optional strong If-Match precondition to a versioned city document."""
    if request.headers.get('If-Match') and not (
            request.if_match.star_tag or request.if_match.contains(str(item.get('version', 0)))):
        abort(412, description='If-Match does not match the current resource version.')


def empty_etag(version, status=204):
    response = current_app.response_class('', status=status)
    response.set_etag(str(version), weak=False)
    return response


def oid(value):
    if not ObjectId.is_valid(value):
        abort(400, description='Invalid ObjectId.')
    return ObjectId(value)


def body(allowed, required=()):
    value = request.get_json()
    if not isinstance(value, dict):
        abort(400, description='Request body must be a JSON object.')
    if set(value) - set(allowed):
        abort(400, description='Unknown or immutable fields: ' + ', '.join(sorted(set(value)-set(allowed))))
    if set(required) - set(value):
        abort(400, description='Missing required fields: ' + ', '.join(sorted(set(required)-set(value))))
    if not value:
        abort(400, description='Supply at least one field.')
    return value


def text(value, name, maximum=200):
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > maximum:
        abort(400, description=f'{name} must be non-empty text of at most {maximum} characters.')
    return value.strip()


def integer(value, name, low, high):
    if type(value) is not int or not low <= value <= high:
        abort(400, description=f'{name} must be an integer from {low} to {high}.')
    return value


def query_int(name, default, low, high):
    raw = request.args.get(name, str(default))
    try:
        value = int(raw)
    except (TypeError, ValueError):
        abort(400, description=f'{name} must be an integer.')
    return integer(value, name, low, high)


def number(value, name, low, high):
    import math
    if (isinstance(value, bool) or not isinstance(value, (float, int)) or
            (isinstance(value, float) and not math.isfinite(value)) or
            not low <= value <= high):
        abort(400, description=f'{name} must be a finite number from {low} to {high}.')
    return value


def query_number(name, default, low, high):
    try:
        value = float(request.args.get(name, default))
    except (TypeError, ValueError):
        abort(400, description=f'{name} must be numeric.')
    return number(value, name, low, high)


def page(items):
    p = query_int('page', 1, 1, 1000000)
    size = query_int('page_size', 10, 1, 100)
    total = len(items)
    return {'data': items[(p-1)*size:p*size], 'page': p, 'page_size': size,
            'total': total, 'pages': (total+size-1)//size}


def child(parent, collection, identity):
    ident = oid(identity)
    found = next((x for x in parent.get(collection, []) if x['_id'] == ident), None)
    if found is None:
        abort(404, description=f'{collection} resource not found under this parent.')
    return found


def city(identity):
    item = db().cities.find_one({'_id': oid(identity)})
    if not item:
        abort(404, description='City not found.')
    return item


def save_city(original, changed, action, target):
    """Compare-and-swap prevents lost nested writes without a replica-set transaction.

    A concurrent writer receives 409. Each city is one
    atomic document. Audit is best effort after the authoritative mutation.
    """
    changed['version'] = original.get('version', 0) + 1
    changed['updated_at'] = now()
    from bson import BSON
    if len(BSON.encode(changed)) > 15 * 1024 * 1024:
        abort(413, description='City document exceeds the 15 MiB application limit.')
    result = db().cities.replace_one({'_id': original['_id'], 'version': original.get('version', 0)}, changed)
    if not result.matched_count:
        abort(409, description='Resource changed concurrently. Read it again and retry.')
    audit(action, target)


def audit(action, target):
    from pymongo.errors import PyMongoError
    try:
        db().audit_log.insert_one({'actor_id': g.user['_id'], 'action': action,
                                  'target': target, 'created_at': now()})
    except PyMongoError:
        current_app.logger.warning('Audit write failed after %s', action)


def owner(item):
    if g.user['role'] != 'admin' and item['user_id'] != g.user['_id']:
        abort(403, description='Only the author or an administrator may change this contribution.')


def stats(place):
    ratings = [r['rating'] for r in place.get('reviews', [])]
    return {'review_count': len(ratings), 'average_rating': round(sum(ratings)/len(ratings), 3) if ratings else None,
            'star_distribution': {str(i): ratings.count(i) for i in range(1, 6)}}


def public_place(place, include_reviews=False):
    value = deepcopy(place)
    value.update(stats(place))
    if not include_reviews:
        value.pop('reviews', None)
    return value
