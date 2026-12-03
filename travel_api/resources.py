"""Nested REST resources. Parent-scoped traversal prevents cross-city ID access."""
from copy import deepcopy
from bson import ObjectId
from flask import Blueprint, request, abort, g
from . import now
from .auth import required
from .common import (db, body, text, integer, number, respond, respond_etag,
                     check_if_match, empty_etag, oid, page, child, city,
                     save_city, audit, owner, public_place)

bp = Blueprint('resources', __name__)
CITY_FIELDS = ['name', 'country', 'description', 'location', 'image_url']
PLACE_FIELDS = ['name', 'category', 'address', 'description', 'location', 'image_url', 'accessible', 'price_level']


def validate(data, kind):
    required_fields = {'city': ['name', 'country'], 'place': ['name', 'category', 'address', 'description'],
                       'review': ['rating', 'comment'], 'reply': ['text']}[kind]
    allowed = {'city': CITY_FIELDS, 'place': PLACE_FIELDS, 'review': ['rating', 'comment'], 'reply': ['text']}[kind]
    value = body(allowed, required_fields if request.method in ('POST', 'PUT') else [])
    for key in value:
        if key == 'rating':
            value[key] = integer(value[key], key, 1, 5)
        elif key == 'price_level':
            value[key] = integer(value[key], key, 0, 4)
        elif key == 'accessible':
            if type(value[key]) is not bool:
                abort(400, description='accessible must be boolean.')
        elif key == 'location':
            loc = value[key]
            if not isinstance(loc, dict) or set(loc) != {'type', 'coordinates'} or loc['type'] != 'Point':
                abort(400, description='location must be a GeoJSON Point.')
            coords = loc['coordinates']
            if not isinstance(coords, list) or len(coords) != 2:
                abort(400, description='coordinates must be [longitude, latitude].')
            number(coords[0], 'longitude', -180, 180)
            number(coords[1], 'latitude', -90, 90)
        else:
            maximum = 2000 if key in ('description', 'comment', 'text') else 250
            value[key] = text(value[key], key, maximum)
            if key == 'image_url':
                from urllib.parse import urlparse
                try:
                    url = urlparse(value[key])
                    hostname = url.hostname
                    url.port  # Accessing port validates malformed port values.
                except ValueError:
                    abort(400, description='image_url must be an absolute HTTP(S) URL.')
                if url.scheme not in ('http', 'https') or not hostname:
                    abort(400, description='image_url must be an absolute HTTP(S) URL.')
    return value


def updated(item, data, allowed):
    # PUT replaces the editable representation; server fields and child arrays survive.
    if request.method == 'PUT':
        for key in allowed:
            item.pop(key, None)
    item.update(data)
    item['updated_at'] = now()


@bp.route('/cities', methods=['GET', 'POST'])
def cities():
    if request.method in ('GET', 'HEAD'):
        import re
        query = {}
        for name in ('name', 'country'):
            if name in request.args:
                query[name] = {'$regex': re.escape(text(request.args[name], name)), '$options': 'i'}
        sort = request.args.get('sort', 'name')
        if sort not in ('name', 'country'):
            abort(400, description='sort must be name or country.')
        direction = request.args.get('order', 'asc')
        if direction not in ('asc', 'desc'):
            abort(400, description='order must be asc or desc.')
        from .common import query_int
        p, size = query_int('page', 1, 1, 1000000), query_int('page_size', 10, 1, 100)
        total = db().cities.count_documents(query)
        items = list(db().cities.find(query, {'places': 0}).sort([(sort, 1 if direction=='asc' else -1), ('_id', 1)]).skip((p-1)*size).limit(size))
        return respond({'data': items, 'page': p, 'page_size': size, 'total': total, 'pages': (total+size-1)//size})
    return create_city()


@required(admin=True)
def create_city():
    data = validate(None, 'city')
    data.update(places=[], version=0, created_at=now())
    data['_id'] = db().cities.insert_one(data).inserted_id
    audit('city.create', str(data['_id']))
    return created(data, '/api/v1/cities/'+str(data['_id']), data['version'])


def created(data, location, version=None):
    response, status = respond(data, 201)
    response.headers['Location'] = location
    if version is not None:
        response.set_etag(str(version), weak=False)
    return response, status


@bp.route('/cities/<city_id>', methods=['GET', 'PATCH', 'PUT', 'DELETE'])
def city_resource(city_id):
    if request.method in ('GET', 'HEAD'):
        value = city(city_id)
        value['places'] = [public_place(p) for p in value['places']]
        return respond_etag(value, value['version'])
    return modify_city(city_id)


@required(admin=True)
def modify_city(city_id):
    old = city(city_id)
    check_if_match(old)
    if request.method == 'DELETE':
        result = db().cities.delete_one({'_id': old['_id'], 'version': old['version']})
        if not result.deleted_count:
            abort(409, description='Concurrent update. Retry.')
        audit('city.delete', city_id)
        return empty_etag(old['version'] + 1)
    data = validate(None, 'city')
    value = deepcopy(old)
    updated(value, data, CITY_FIELDS)
    save_city(old, value, 'city.update', city_id)
    value['places'] = [public_place(p) for p in value['places']]
    return respond_etag(value, value['version'])


@bp.route('/cities/<city_id>/places', methods=['GET', 'POST'])
def places(city_id):
    if request.method == 'POST':
        return create_place(city_id)
    value = city(city_id)
    from .queries import filter_places
    return respond(page(filter_places([public_place(p) for p in value['places']])))


@required(admin=True)
def create_place(city_id):
    data = validate(None, 'place')
    old = city(city_id)
    value = deepcopy(old)
    if len(value['places']) >= 100:
        abort(409, description='City capacity of 100 places reached.')
    data.update(_id=ObjectId(), reviews=[], created_at=now())
    value['places'].append(data)
    save_city(old, value, 'place.create', str(data['_id']))
    return created(public_place(data), request.path+'/'+str(data['_id']), value['version'])


@bp.route('/cities/<city_id>/places/<place_id>', methods=['GET', 'PATCH', 'PUT', 'DELETE'])
def place_resource(city_id, place_id):
    if request.method in ('GET', 'HEAD'):
        value = city(city_id)
        return respond_etag(public_place(child(value, 'places', place_id)), value['version'])
    return modify_place(city_id, place_id)


@required(admin=True)
def modify_place(city_id, place_id):
    old = city(city_id)
    check_if_match(old)
    value = deepcopy(old)
    item = child(value, 'places', place_id)
    if request.method == 'DELETE':
        value['places'].remove(item)
    else:
        updated(item, validate(None, 'place'), PLACE_FIELDS)
    save_city(old, value, 'place.'+request.method.lower(), place_id)
    return empty_etag(value['version']) if request.method == 'DELETE' else respond_etag(public_place(item), value['version'])


def nested(city_id, place_id, review_id=None, reply_id=None):
    old = city(city_id)
    value = deepcopy(old)
    place = child(value, 'places', place_id)
    review = child(place, 'reviews', review_id) if review_id else None
    reply = child(review, 'replies', reply_id) if reply_id else None
    return old, value, place, review, reply


@bp.route('/cities/<city_id>/places/<place_id>/reviews', methods=['GET', 'POST'])
def reviews(city_id, place_id):
    if request.method == 'POST':
        return create_review(city_id, place_id)
    _, _, place, _, _ = nested(city_id, place_id)
    items = place['reviews']
    sort, order = request.args.get('sort', 'date'), request.args.get('order', 'desc')
    if sort not in ('date', 'rating') or order not in ('asc', 'desc'):
        abort(400, description='sort must be date/rating; order must be asc/desc.')
    items.sort(key=lambda r: (r['created_at'] if sort=='date' else r['rating'], str(r['_id'])), reverse=order=='desc')
    return respond(page(items))


@required()
def create_review(city_id, place_id):
    data = validate(None, 'review')
    old, value, place, _, _ = nested(city_id, place_id)
    if len(place['reviews']) >= 200:
        abort(409, description='Place capacity of 200 reviews reached.')
    data.update(_id=ObjectId(), user_id=g.user['_id'], created_at=now(), replies=[], likes=[])
    place['reviews'].append(data)
    save_city(old, value, 'review.create', str(data['_id']))
    return created(data, request.path+'/'+str(data['_id']), value['version'])


@bp.route('/cities/<city_id>/places/<place_id>/reviews/<review_id>', methods=['GET', 'PATCH', 'PUT', 'DELETE'])
def review_resource(city_id, place_id, review_id):
    if request.method in ('GET', 'HEAD'):
        _, value, _, review, _ = nested(city_id, place_id, review_id)
        return respond_etag(review, value['version'])
    return modify_review(city_id, place_id, review_id)


@required()
def modify_review(city_id, place_id, review_id):
    old, value, place, item, _ = nested(city_id, place_id, review_id)
    check_if_match(old)
    owner(item)
    if request.method == 'DELETE':
        place['reviews'].remove(item)
    else:
        updated(item, validate(None, 'review'), ['rating', 'comment'])
    save_city(old, value, 'review.'+request.method.lower(), review_id)
    return empty_etag(value['version']) if request.method == 'DELETE' else respond_etag(item, value['version'])


@bp.route('/cities/<city_id>/places/<place_id>/reviews/<review_id>/replies', methods=['GET', 'POST'])
def replies(city_id, place_id, review_id):
    if request.method in ('GET', 'HEAD'):
        return respond(page(nested(city_id, place_id, review_id)[3]['replies']))
    return create_reply(city_id, place_id, review_id)


@required()
def create_reply(city_id, place_id, review_id):
    data = validate(None, 'reply')
    old, value, _, review, _ = nested(city_id, place_id, review_id)
    if len(review['replies']) >= 50:
        abort(409, description='Review capacity of 50 replies reached.')
    data.update(_id=ObjectId(), user_id=g.user['_id'], created_at=now())
    review['replies'].append(data)
    save_city(old, value, 'reply.create', str(data['_id']))
    return created(data, request.path+'/'+str(data['_id']), value['version'])


@bp.route('/cities/<city_id>/places/<place_id>/reviews/<review_id>/replies/<reply_id>', methods=['GET', 'PATCH', 'PUT', 'DELETE'])
def reply_resource(city_id, place_id, review_id, reply_id):
    if request.method in ('GET', 'HEAD'):
        _, value, _, _, reply = nested(city_id, place_id, review_id, reply_id)
        return respond_etag(reply, value['version'])
    return modify_reply(city_id, place_id, review_id, reply_id)


@required()
def modify_reply(city_id, place_id, review_id, reply_id):
    old, value, _, review, item = nested(city_id, place_id, review_id, reply_id)
    check_if_match(old)
    owner(item)
    if request.method == 'DELETE':
        review['replies'].remove(item)
    else:
        updated(item, validate(None, 'reply'), ['text'])
    save_city(old, value, 'reply.'+request.method.lower(), reply_id)
    return empty_etag(value['version']) if request.method == 'DELETE' else respond_etag(item, value['version'])


@bp.get('/cities/<city_id>/places/<place_id>/reviews/<review_id>/likes')
def likes(city_id, place_id, review_id):
    items = nested(city_id, place_id, review_id)[3]['likes']
    return respond(page(items))


@bp.route('/cities/<city_id>/places/<place_id>/reviews/<review_id>/likes/me', methods=['PUT', 'DELETE'])
@required()
def like(city_id, place_id, review_id):
    old, value, _, review, _ = nested(city_id, place_id, review_id)
    check_if_match(old)
    existing = next((x for x in review['likes'] if x['user_id'] == g.user['_id']), None)
    if request.method == 'PUT':
        if existing:
            return respond_etag(existing, old['version'])  # idempotent, never duplicates
        if len(review['likes']) >= 200:
            abort(409, description='Review like capacity reached.')
        item = {'_id': ObjectId(), 'user_id': g.user['_id'], 'created_at': now()}
        review['likes'].append(item)
        save_city(old, value, 'like.create', review_id)
        return created(item, request.path, value['version'])
    if existing:
        review['likes'].remove(existing)
        save_city(old, value, 'like.delete', review_id)
    return empty_etag(value['version'] if existing else old['version'])
