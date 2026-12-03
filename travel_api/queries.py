"""Domain-specific search, geospatial queries and MongoDB aggregation pipelines."""
import re
from datetime import datetime, timedelta, timezone
from flask import Blueprint, request, abort
from .common import db, respond, page, text, query_int, query_number, public_place
from .auth import required

bp = Blueprint('queries', __name__)


def filter_places(items):
    q = request.args.get('q', '').strip().casefold()
    category = request.args.get('category', '').strip().casefold()
    minimum = query_number('min_rating', 0, 0, 5)
    maximum = query_number('max_rating', 5, 0, 5)
    if minimum > maximum:
        abort(400, description='min_rating cannot exceed max_rating.')
    if 'accessible' in request.args and request.args['accessible'] not in ('true', 'false'):
        abort(400, description='accessible must be true or false.')
    result = []
    for p in items:
        if q and q not in p['name'].casefold():
            continue
        if category and category != p['category'].casefold():
            continue
        if ('min_rating' in request.args or 'max_rating' in request.args) and (p['average_rating'] is None or not minimum <= p['average_rating'] <= maximum):
            continue
        if 'accessible' in request.args and p.get('accessible') != (request.args['accessible']=='true'):
            continue
        result.append(p)
    sort = request.args.get('sort', 'name')
    order = request.args.get('order', 'asc')
    if sort not in ('name', 'rating', 'review_count') or order not in ('asc', 'desc'):
        abort(400, description='sort must be name/rating/review_count; order must be asc/desc.')
    field = {'rating': 'average_rating'}.get(sort, sort)
    # Unrated places consistently appear last regardless of direction.
    rated = [x for x in result if x.get(field) is not None]
    unrated = [x for x in result if x.get(field) is None]
    rated.sort(key=lambda p: (p[field], str(p['_id'])), reverse=order=='desc')
    return rated+unrated


@bp.get('/places')
def search_places():
    match = {}
    if 'country' in request.args:
        match['country'] = {'$regex': '^'+re.escape(text(request.args['country'], 'country'))+'$', '$options': 'i'}
    q = request.args.get('q', '').strip()
    category = request.args.get('category', '').strip()
    minimum = query_number('min_rating', 0, 0, 5)
    maximum = query_number('max_rating', 5, 0, 5)
    if minimum > maximum:
        abort(400, description='min_rating cannot exceed max_rating.')
    if 'accessible' in request.args and request.args['accessible'] not in ('true', 'false'):
        abort(400, description='accessible must be true or false.')
    sort = request.args.get('sort', 'name')
    order = request.args.get('order', 'asc')
    if sort not in ('name', 'rating', 'review_count') or order not in ('asc', 'desc'):
        abort(400, description='sort must be name/rating/review_count; order must be asc/desc.')
    p = query_int('page', 1, 1, 1000000)
    size = query_int('page_size', 10, 1, 100)
    reviews = {'$ifNull': ['$places.reviews', []]}
    pipeline = [{'$match': match}, {'$unwind': '$places'}, {'$set': {
        'review_count': {'$size': reviews},
        'average_rating': {'$avg': '$places.reviews.rating'},
    }}]
    filters = {}
    if q:
        filters['places.name'] = {'$regex': re.escape(text(q, 'q')), '$options': 'i'}
    if category:
        filters['places.category'] = {'$regex': '^'+re.escape(text(category, 'category'))+'$', '$options': 'i'}
    if 'accessible' in request.args:
        filters['places.accessible'] = request.args['accessible'] == 'true'
    if 'min_rating' in request.args or 'max_rating' in request.args:
        filters['average_rating'] = {'$gte': minimum, '$lte': maximum}
    if filters:
        pipeline.append({'$match': filters})
    pipeline.append({'$set': {'rating_missing': {'$cond': [{'$eq': ['$average_rating', None]}, 1, 0]}}})
    direction = 1 if order == 'asc' else -1
    sort_field = {'name': 'places.name', 'rating': 'average_rating', 'review_count': 'review_count'}[sort]
    sort_spec = {'rating_missing': 1, sort_field: direction, 'places._id': 1} if sort == 'rating' else {sort_field: direction, 'places._id': 1}
    pipeline += [{'$sort': sort_spec}, {'$project': {
        '_id': '$places._id', 'name': '$places.name', 'category': '$places.category',
        'address': '$places.address', 'description': '$places.description',
        'location': '$places.location', 'image_url': '$places.image_url',
        'synthetic': '$places.synthetic', 'accessible': '$places.accessible',
        'price_level': '$places.price_level', 'created_at': '$places.created_at',
        'updated_at': '$places.updated_at', 'city_id': '$_id', 'city_name': '$name',
        'country': '$country', 'review_count': 1,
        'average_rating': {'$round': ['$average_rating', 3]},
        'star_distribution': {
            str(star): {'$size': {'$filter': {'input': reviews, 'as': 'review',
                                             'cond': {'$eq': ['$$review.rating', star]}}}}
            for star in range(1, 6)
        },
    }}, {'$facet': {
        'data': [{'$skip': (p-1)*size}, {'$limit': size}],
        'metadata': [{'$count': 'total'}],
    }}]
    result = next(iter(db().cities.aggregate(pipeline)), {'data': [], 'metadata': []})
    total = result['metadata'][0]['total'] if result['metadata'] else 0
    return respond({'data': result['data'], 'page': p, 'page_size': size,
                    'total': total, 'pages': (total+size-1)//size})


@bp.get('/analytics/rankings')
def rankings():
    match = {}
    if 'city_id' in request.args:
        from .common import oid
        match['_id'] = oid(request.args['city_id'])
    pipeline = [{'$match': match}, {'$unwind': '$places'}]
    if 'category' in request.args:
        pipeline.append({'$match': {'places.category': text(request.args['category'], 'category')}})
    pipeline += [{'$project': {'_id': '$places._id', 'name': '$places.name', 'city_id': '$_id',
        'city': '$name', 'category': '$places.category', 'review_count': {'$size': '$places.reviews'},
        'average_rating': {'$avg': '$places.reviews.rating'}}},
        {'$match': {'review_count': {'$gte': query_int('min_reviews', 1, 1, 200)}}},
        {'$sort': {'average_rating': -1, 'review_count': -1, '_id': 1}},
        {'$limit': query_int('limit', 10, 1, 100)}]
    return respond({'data': list(db().cities.aggregate(pipeline)), 'method': 'minimum-review threshold; mean descending'})


@bp.get('/analytics/summary')
def summary():
    counts = list(db().cities.aggregate([{'$unwind': '$places'}, {'$group': {
        '_id': '$places.category', 'places': {'$sum': 1}, 'reviews': {'$sum': {'$size': '$places.reviews'}}}},
        {'$sort': {'_id': 1}}]))
    stars = list(db().cities.aggregate([{'$unwind': '$places'}, {'$unwind': '$places.reviews'},
        {'$group': {'_id': '$places.reviews.rating', 'count': {'$sum': 1}}}, {'$sort': {'_id': 1}}]))
    return respond({'cities': db().cities.count_documents({}), 'categories': counts, 'star_distribution': stars})


def query_date(name):
    raw = request.args.get(name)
    if raw is None:
        return None
    try:
        return datetime.strptime(raw, '%Y-%m-%d').replace(tzinfo=timezone.utc)
    except ValueError:
        abort(400, description=f'{name} must use YYYY-MM-DD.')


@bp.get('/analytics/trends')
def trends():
    interval = request.args.get('interval', 'month')
    if interval not in ('day', 'week', 'month', 'quarter'):
        abort(400, description='interval must be day, week, month or quarter.')
    start, end = query_date('date_from'), query_date('date_to')
    if start and end and start > end:
        abort(400, description='date_from cannot exceed date_to.')
    root_match = {}
    if 'city_id' in request.args:
        from .common import oid
        root_match['_id'] = oid(request.args['city_id'])
    pipeline = [{'$match': root_match}, {'$unwind': '$places'}]
    if 'category' in request.args:
        pipeline.append({'$match': {'places.category': {
            '$regex': '^'+re.escape(text(request.args['category'], 'category'))+'$', '$options': 'i'}}})
    pipeline.append({'$unwind': '$places.reviews'})
    date_match = {}
    if start:
        date_match['$gte'] = start
    if end:
        if end.date() == datetime.max.date():
            date_match['$lte'] = datetime.max.replace(tzinfo=timezone.utc)
        else:
            date_match['$lt'] = end + timedelta(days=1)
    if date_match:
        pipeline.append({'$match': {'places.reviews.created_at': date_match}})
    pipeline += [{'$group': {
        '_id': {'category': '$places.category', 'period': {'$dateTrunc': {
            'date': '$places.reviews.created_at', 'unit': interval, 'timezone': 'UTC'}}},
        'review_count': {'$sum': 1}, 'average_rating': {'$avg': '$places.reviews.rating'},
    }}, {'$sort': {'_id.category': 1, '_id.period': 1}}, {'$setWindowFields': {
        'partitionBy': '$_id.category', 'sortBy': {'_id.period': 1},
        'output': {
            'rolling_average_rating': {'$avg': '$average_rating', 'window': {'documents': [-2, 0]}},
            'cumulative_reviews': {'$sum': '$review_count', 'window': {'documents': ['unbounded', 'current']}},
        },
    }}, {'$project': {
        '_id': 0, 'category': '$_id.category', 'period': '$_id.period', 'review_count': 1,
        'average_rating': {'$round': ['$average_rating', 3]},
        'rolling_average_rating': {'$round': ['$rolling_average_rating', 3]},
        'cumulative_reviews': 1,
    }}]
    return respond({'data': list(db().cities.aggregate(pipeline)), 'interval': interval})


@bp.get('/cities/nearby')
def nearby():
    if not {'longitude', 'latitude'} <= set(request.args):
        abort(400, description='longitude and latitude are required.')
    longitude = query_number('longitude', 0, -180, 180)
    latitude = query_number('latitude', 0, -90, 90)
    distance = query_number('radius_km', 50, 0.1, 20000)
    limit = query_int('limit', 10, 1, 100)
    pipeline = [{'$geoNear': {'near': {'type': 'Point', 'coordinates': [longitude, latitude]},
                             'distanceField': 'distance_metres', 'maxDistance': distance*1000, 'spherical': True}},
                {'$limit': limit}, {'$project': {'places': 0}}]
    return respond({'data': list(db().cities.aggregate(pipeline))})


@bp.get('/admin/audit')
@required(admin=True)
def audits():
    from .common import query_int
    p, size = query_int('page', 1, 1, 1000000), query_int('page_size', 10, 1, 100)
    total = db().audit_log.count_documents({})
    return respond({'data': list(db().audit_log.find().sort([('created_at', -1), ('_id', 1)]).skip((p-1)*size).limit(size)),
                    'total': total, 'page': p, 'page_size': size, 'pages': (total+size-1)//size})
