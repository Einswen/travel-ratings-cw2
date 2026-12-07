"""Account management, password hashing, expiring JWTs and persistent revocation."""
from functools import wraps
from datetime import timedelta
import re
import uuid
import jwt
from flask import Blueprint, current_app, request, abort, g
from werkzeug.security import generate_password_hash, check_password_hash
from . import now
from .common import db, body, text, respond, oid, audit, page

bp = Blueprint('auth', __name__)


def required(admin=False):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            header = request.headers.get('Authorization', '')
            if not header.startswith('Bearer '):
                abort(401, description='Supply an Authorization: Bearer token.')
            try:
                claims = jwt.decode(header[7:], current_app.config['JWT_SECRET'], algorithms=['HS256'],
                                    issuer='travel-ratings', audience='travel-api',
                                    options={'require': ['exp', 'iat', 'jti', 'sub']})
            except jwt.InvalidTokenError:
                abort(401, description='Invalid or expired token.')
            if db().revoked_tokens.find_one({'jti': claims['jti']}):
                abort(401, description='Token has been revoked.')
            user = db().users.find_one({'_id': oid(claims['sub']), 'active': True})
            if not user:
                abort(401, description='Account is unavailable.')
            if admin and user['role'] != 'admin':
                abort(403, description='Administrator privileges required.')
            g.user, g.claims = user, claims
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def username(value):
    value = text(value, 'username', 40).lower()
    if not re.fullmatch(r'[a-z0-9_]{3,40}', value):
        abort(400, description='username must contain 3–40 lowercase letters, digits or underscores.')
    return value


def password(value):
    if not isinstance(value, str) or not 10 <= len(value) <= 128:
        abort(400, description='password must contain 10–128 characters.')
    return value


def public(user):
    return {k: v for k, v in user.items() if k != 'password_hash'}


@bp.post('/auth/register')
def register():
    data = body(['username', 'password', 'display_name'], ['username', 'password'])
    user = {'username': username(data['username']), 'password_hash': generate_password_hash(password(data['password'])),
            'display_name': text(data.get('display_name', data['username']), 'display_name', 80),
            'role': 'user', 'active': True, 'created_at': now()}
    user['_id'] = db().users.insert_one(user).inserted_id
    response, status = respond(public(user), 201)
    response.headers['Location'] = '/api/v1/users/me'
    return response, status


@bp.post('/auth/login')
def login():
    data = body(['username', 'password'], ['username', 'password'])
    name = username(data['username'])
    secret = password(data['password'])
    user = db().users.find_one({'username': name, 'active': True})
    if not user or not check_password_hash(user['password_hash'], secret):
        abort(401, description='Invalid username or password.')
    issued = now()
    token = jwt.encode({'sub': str(user['_id']), 'iat': issued, 'exp': issued+timedelta(hours=1),
                        'jti': str(uuid.uuid4()), 'iss': 'travel-ratings', 'aud': 'travel-api'},
                       current_app.config['JWT_SECRET'], algorithm='HS256')
    return respond({'access_token': token, 'token_type': 'Bearer', 'expires_in': 3600, 'user': public(user)})


@bp.post('/auth/logout')
@required()
def logout():
    from datetime import datetime, timezone
    db().revoked_tokens.insert_one({'jti': g.claims['jti'],
        'expires_at': datetime.fromtimestamp(g.claims['exp'], timezone.utc)})
    return '', 204


@bp.get('/users/me')
@required()
def me():
    return respond(public(g.user))


@bp.patch('/users/me')
@required()
def update_me():
    data = body(['display_name'])
    data['display_name'] = text(data['display_name'], 'display_name', 80)
    db().users.update_one({'_id': g.user['_id']}, {'$set': data})
    g.user.update(data)
    audit('profile.update', str(g.user['_id']))
    return respond(public(g.user))


@bp.delete('/users/me')
@required()
def delete_me():
    if g.user['role'] == 'admin':
        abort(403, description='Administrator self-deactivation is disabled.')
    # Keep stable contributor references while disabling login and all old JWTs.
    db().users.update_one({'_id': g.user['_id']}, {'$set': {'active': False, 'display_name': 'Deactivated user'}})
    audit('account.deactivate', str(g.user['_id']))
    return '', 204


@bp.get('/users')
@required(admin=True)
def users():
    return respond(page([public(u) for u in db().users.find().sort('username', 1)]))


@bp.patch('/users/<user_id>')
@required(admin=True)
def update_user(user_id):
    target = db().users.find_one({'_id': oid(user_id)})
    if not target:
        abort(404, description='Account not found.')
    if target['_id'] == g.user['_id']:
        abort(403, description='Administrators cannot change their own role or status here.')
    data = body(['display_name', 'role', 'active'])
    if 'display_name' in data:
        data['display_name'] = text(data['display_name'], 'display_name', 80)
    if 'role' in data and data['role'] not in ('user', 'admin'):
        abort(400, description='role must be user or admin.')
    if 'active' in data and type(data['active']) is not bool:
        abort(400, description='active must be boolean.')
    removed_admin = target['role'] == 'admin' and target['active'] and (
        data.get('role') == 'user' or data.get('active') is False)
    if removed_admin and db().users.count_documents({'role': 'admin', 'active': True}) <= 1:
        abort(409, description='The last active administrator cannot be demoted or deactivated.')
    db().users.update_one({'_id': target['_id']}, {'$set': data})
    audit('user.update', str(target['_id']))
    return respond(public({**target, **data}))
