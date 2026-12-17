# Platforma za razmenu ribolovnih lokacija i ulova

Projekat iz predmeta Distribuirani računarski sistemi 2026/2027, tim 7.

| Komponenta | Tehnologija | Folder |
|---|---|---|
| Client | React + Vite | `frontend/` |
| Engine | Python 3.9 + Flask | `backend/` |
| Database | MySQL 8 (SQLAlchemy ORM) | Docker |
| Keš | Redis 7 | Docker |

## Pokretanje (Windows, PowerShell)

Potrebno: Python 3.9 (pyenv), pipenv, **Node.js 22.12 ili noviji** (Vite 8 to zahteva; npr. Node 24 LTS), Docker Desktop.

**1. MySQL i Redis** (iz korena projekta, Docker Desktop mora biti upaljen):

```
copy .env.example .env
docker compose up -d
```

MySQL je podrazumevano na portu **3307** (da se ne sudari sa lokalnim MySQL-om), Redis na 6379.
Ako ti 3307 ne radi, u `.env` u korenu promeni `MYSQL_HOST_PORT` (npr. `33060`), pa **isti port**
upiši u `DATABASE_URL` u `backend/.env` i ponovo pokreni `docker compose up -d`.
Iz MySQL Workbench-a: host `localhost`, port iz `MYSQL_HOST_PORT`, korisnik `drs_user`, lozinka `drs_pass`, baza `drs`.

**2. Backend:**

```
cd backend
copy .env.example .env
pipenv install
pipenv run flask seed
pipenv run flask run
```

Provera: http://localhost:5000/api/health mora da vrati `"database": "ok"` i `"redis": "ok"`.

**3. Frontend** (u novom terminalu):

```
cd frontend
copy .env.example .env
npm install
npm run dev
```

Aplikacija: http://localhost:5173

### Komande za bazu

| Komanda | Šta radi |
|---|---|
| `pipenv run flask init-db` | pravi tabele koje ne postoje |
| `pipenv run flask seed` | pravi tabele i dodaje test naloge |
| `pipenv run flask reset-db` | **briše sve** i pravi tabele ponovo (kad se promeni postojeći model) |

Tabele pravimo sa `db.create_all()`, kao na vežbama. `create_all` ne menja postojeću tabelu,
pa kad neko doda kolonu u postojeći model, svi pokrenu `flask reset-db` pa `flask seed`.

## Test nalozi

Svi imaju lozinku `Test1234!` (definisano u `backend/app/seed.py`).

| Email | Uloga | Za šta služi |
|---|---|---|
| admin@drs.test | ADMIN | admin funkcije |
| ribolovac@drs.test | FISHERMAN | običan korisnik, šalje zahtev za autora |
| autor1@drs.test | AUTHOR | objavljuje lokacije |
| autor2@drs.test | AUTHOR | provera da autor ne može da menja tuđu lokaciju |

Za proveru **stvarnog slanja mejlova** (obavezno na odbrani, Mailpit nije dovoljan) upiši svoju pravu adresu
u `DEMO_EMAIL` u `backend/.env` i pokreni `flask seed`: dobićeš ribolovca sa tom adresom.

Kad napravite lokacije, ocene i komentare, dopunite `seed.py` da na KT dođemo sa pripremljenim podacima.

## Dogovori (važe za sve)

### Uloge

Vrednosti u bazi i API-ju: `FISHERMAN` (ribolovac), `AUTHOR` (autor), `ADMIN`.
Definisane u `backend/app/models/user.py` (`Role`) i `frontend/src/constants.js` (`ROLES`).
Nov korisnik je uvek `FISHERMAN`; ulogu ne bira pri registraciji.

### JWT i trenutni korisnik

- Token se šalje u headeru: `Authorization: Bearer <token>` (frontend to radi automatski, `src/api/client.js`).
- U tokenu je samo ID korisnika (`identity=str(user.id)`).
- Ulogu uvek čitamo **iz baze**, ne iz tokena, jer admin može da je promeni dok je token važeći.
- Na backendu koristiti `backend/app/utils/auth.py`:

```python
from app.utils.auth import get_current_user, login_required, role_required
from app.models import Role

@bp.post("")
@role_required(Role.AUTHOR)
def create_location():
    user = get_current_user()
```

- Na frontendu: `const { user } = useAuth()` i `<ProtectedRoute roles={[ROLES.ADMIN]}>`.

### Format odgovora

- Uspeh: JSON objekat ili lista (`user.to_dict()` i slično).
- Greška: `{"message": "Opis greške na srpskom"}` sa odgovarajućim statusom:
  400 neispravni podaci, 401 nije prijavljen, 403 nema pravo, 404 ne postoji, 409 već postoji, 429 blokiran.
- Validacija se radi **i na frontendu i na backendu**.

### Zajednički frontend fajlovi

Stranicu uređuje samo njen vlasnik. Ostali prave zasebnu komponentu u `frontend/src/components/`, a vlasnik je ubacuje:
Dimitrijev `AuthorRequestButton` ide u Vladimirov `Profile.jsx`; Vladimirovi `RatingStars` i `FavoriteButton`
i Dimitrijev `Comments` idu u Urošev `LocationDetail.jsx`.

### Izmena profila

`PUT /api/users/me` menja samo 8 podataka profila. Polja `role`, `id`, `created_at` i lozinku server ignoriše.

### WebSocket

`/ws/admin?token=<JWT>` proverava token, ADMIN ulogu i crnu listu tokena (odjavljen token ne može da otvori vezu).

### Nazivi tabela

Množina, engleski, snake_case: `users`, `locations`, `ratings`, `favorites`, `comments`, `author_requests`.
Strani ključevi: `user_id`, `location_id`. Svaki novi model dodati u `backend/app/models/__init__.py`.

### Slike

Čuvaju se u bazi kao BLOB (`MEDIUMBLOB`, do 16 MB; asistent je to odobrio), uz kolonu za mimetype.
Upload: `multipart/form-data`, polje `image`, maksimalno 5 MB. Prikaz: `GET .../image` vraća sliku.

### Brisanje korisnika

Kad admin obriše korisnika, brišu se i svi njegovi podaci: lokacije (sa njihovim ocenama, omiljenima i
komentarima), njegove ocene, omiljene, komentari i zahtevi za autora (`ondelete="CASCADE"`).
Ovo je dosledno i sistem ostaje konzistentan, kako asistent traži.

### API rute

| Metoda | Ruta | Ko | Zadužen |
|---|---|---|---|
| POST | `/api/auth/register` | svi | Feki |
| POST | `/api/auth/login` | svi | Feki |
| POST | `/api/auth/logout` | prijavljen | Feki |
| GET | `/api/auth/me` | prijavljen | Feki (već radi) |
| GET / PUT | `/api/users/me` | prijavljen | Vladimir |
| PUT | `/api/users/me/image` | prijavljen | Vladimir |
| GET | `/api/users/<id>/image` | prijavljen | Vladimir |
| GET | `/api/admin/users` | ADMIN | Vladimir |
| DELETE | `/api/admin/users/<id>` | ADMIN | Vladimir |
| POST | `/api/locations/<id>/rating` | prijavljen, ne vlasnik | Vladimir |
| POST / DELETE | `/api/locations/<id>/favorite` | prijavljen | Vladimir |
| GET | `/api/users/me/favorites` | prijavljen | Vladimir |
| POST | `/api/author-requests` | FISHERMAN | Dimitrije |
| GET | `/api/author-requests/me` | prijavljen | Dimitrije |
| GET | `/api/author-requests` | ADMIN | Dimitrije |
| POST | `/api/author-requests/<id>/approve` | ADMIN | Dimitrije |
| POST | `/api/author-requests/<id>/reject` | ADMIN | Dimitrije |
| WS | `/ws/admin?token=<JWT>` | ADMIN | Dimitrije |
| GET / POST | `/api/locations/<id>/comments` | prijavljen | Dimitrije |
| GET | `/api/locations` | prijavljen | Uroš |
| GET | `/api/locations/<id>` | prijavljen | Uroš |
| POST | `/api/locations` | AUTHOR | Uroš |
| PUT / DELETE | `/api/locations/<id>` | vlasnik | Uroš |
| GET / PUT | `/api/locations/<id>/image` | GET svi, PUT vlasnik | Uroš |

## Podela posla za KT1 (sreda, 23. decembar)

KT1 = prve tri celine specifikacije: autentifikacija, upravljanje korisnicima, upravljanje ribolovnim lokacijama.

| Član | Zaduženje (backend + frontend) |
|---|---|
| Feki | registracija, prijava (JWT), heširanje lozinke, Redis brojanje pokušaja i blokada, odjava (crna lista), zaštita ruta i uloga; forme za registraciju i prijavu |
| Vladimir | svoj profil i slika profila, admin pregled i brisanje korisnika, ocene i omiljene lokacije |
| Dimitrije | zahtevi za autora, odobravanje/odbijanje uz razlog, WebSocket obaveštenje adminu, pravi imejl iz zasebnog procesa (`multiprocessing`), osnovni komentari |
| Uroš | model lokacije sa svim poljima, validacije, slika, dodavanje/izmena/brisanje uz proveru vlasnika, lista i detalji lokacija, povezivanje ocena, omiljenih i komentara na stranici detalja |

Svaki fajl koji neko treba da popuni ima na vrhu komentar sa imenom i TODO listom.
**Uroš prvo pravi model `Location`**, jer ocene, omiljene i komentari zavise od tabele `locations`.

## Rad sa Git-om

- Svako radi na svojoj grani: `feature/auth`, `feature/users`, `feature/author-requests`, `feature/locations`.
- Pre početka rada: `git checkout main`, `git pull`, pa `git checkout feature/...` i `git merge main`.
- Kad je deo gotov i testiran, spaja se u `main` (pull request ili merge), pa ostali povuku `main`.
- Fajl `.env` se **nikad** ne commit-uje (lozinke, ključevi); commit-uje se samo `.env.example`.
