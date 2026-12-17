"""WEBSOCKET - zaduzen: Dimitrije (flask-sock, isto kao vezba 6)

Dogovor: /ws/admin?token=<JWT>  -> samo ADMIN; server salje JSON poruke tipa
    {"type": "author_request.created", "data": {...}}

TODO: proveriti token iz query parametra (flask_jwt_extended.decode_token),
cuvati listu povezanih admin konekcija i slati im poruku kad stigne novi zahtev.
"""
from ..extensions import sock


@sock.route("/ws/echo")
def echo(ws):
    """Test ruta iz vezbe 6: vraca poruku nazad. Obrisati kad proradi pravi WS."""
    while True:
        message = ws.receive()
        ws.send("Hi " + message)
