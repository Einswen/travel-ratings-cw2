"""Application factory and MongoDB infrastructure for Travel Ratings."""
import os
import secrets
from datetime import datetime, timezone
from flask import Flask, jsonify
from pymongo import MongoClient, ASCENDING
from pymongo.errors import PyMongoError, DuplicateKeyError
from werkzeug.exceptions import HTTPException


def create_app(config=None):
    app = Flask(__name__)
    app.config.update(MONGO_URI=os.getenv('MONGO_URI', 'mongodb://127.0.0.1:27018'),
                      DB_NAME=os.getenv('DB_NAME', 'travel_ratings'),
                      JWT_SECRET=os.getenv('JWT_SECRET') or secrets.token_hex(32),
                      MAX_CONTENT_LENGTH=256 * 1024, TESTING=False)
    app.config.update(config or {})
    client = MongoClient(app.config['MONGO_URI'], serverSelectionTimeoutMS=3000)
    app.extensions['mongo_client'] = client
    app.extensions['db'] = client[app.config['DB_NAME']]
    from .auth import bp as auth
    from .resources import bp as resources
    from .queries import bp as queries
    for bp in (auth, resources, queries):
        app.register_blueprint(bp, url_prefix='/api/v1')

    @app.get('/api/v1/health')
    def health():
        client.admin.command('ping')
        return jsonify(status='ok', service='Travel Ratings API')

    @app.errorhandler(HTTPException)
    def http_error(exc):
        response = exc.get_response()
        response.data = app.json.dumps({'error': {'status': exc.code, 'message': exc.description}})
        response.content_type = 'application/json'
        return response

    @app.errorhandler(DuplicateKeyError)
    def duplicate(exc):
        return jsonify(error={'status': 409, 'message': 'A unique value already exists.'}), 409

    @app.errorhandler(PyMongoError)
    def database_error(exc):
        app.logger.error('MongoDB operation failed: %s', type(exc).__name__)
        return jsonify(error={'status': 503, 'message': 'Database unavailable. Retry later.'}), 503

    @app.errorhandler(Exception)
    def unexpected(exc):
        if app.testing:
            raise exc
        app.logger.exception('Unexpected request failure')
        return jsonify(error={'status': 500, 'message': 'Internal server error.'}), 500
    return app


def ensure_indexes(db):
    db.users.create_index('username', unique=True)
    db.revoked_tokens.create_index('jti', unique=True)
    db.revoked_tokens.create_index('expires_at', expireAfterSeconds=0)
    db.cities.create_index([('country', ASCENDING), ('name', ASCENDING)])
    db.cities.create_index([('location', '2dsphere')])
    db.audit_log.create_index('created_at')


def now():
    return datetime.now(timezone.utc)
