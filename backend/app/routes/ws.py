import json
import time
from queue import Empty, Queue
from threading import Lock

from flask import Blueprint, current_app, request
from flask_jwt_extended import decode_token
from flask_jwt_extended.exceptions import JWTExtendedException
from jwt import PyJWTError
from simple_websocket import ConnectionClosed

from ..extensions import db, get_redis, sock
from ..models import Role, User

bp = Blueprint("admin_ws", __name__)

connections = set()
connections_lock = Lock()


def is_admin(payload):
    try:
        if payload["exp"] <= time.time():
            return False

        if payload.get("type") != "access":
            return False

        if get_redis().exists(f"jwt_blacklist:{payload['jti']}"):
            return False

        user = db.session.get(User, int(payload["sub"]))

        return user is not None and user.role == Role.ADMIN
    finally:
        db.session.remove()


def notify_admins(data):
    message = json.dumps({
        "type": "author_request.created",
        "data": data,
    }, ensure_ascii=False)

    with connections_lock:
        for connection in connections:
            connection.put(message)


def notify_followers(catch):
    """Obaveštava korisnike koji prate lokaciju da je na njoj zabeležen nov ulov.
    Zove se posle upisa ulova u bazu."""


@sock.route("/ws/admin", bp=bp)
def admin_socket(ws):
    origin = request.headers.get("Origin")

    if origin and origin != current_app.config["CLIENT_URL"]:
        ws.close(reason=1008)
        return

    token = request.args.get("token", "")

    try:
        payload = decode_token(token)

        if not is_admin(payload):
            ws.close(reason=1008)
            return

    except (JWTExtendedException, PyJWTError, KeyError, ValueError):
        ws.close(reason=1008)
        return

    messages = Queue()

    with connections_lock:
        connections.add(messages)

    try:
        while ws.connected:
            if not is_admin(payload):
                ws.close(reason=1008)
                break

            try:
                message = messages.get(timeout=2)
            except Empty:
                continue

            if not is_admin(payload):
                ws.close(reason=1008)
                break

            ws.send(message)

    except ConnectionClosed:
        pass

    finally:
        with connections_lock:
            connections.discard(messages)