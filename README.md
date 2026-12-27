# Platforma za razmenu ribolovnih lokacija i ulova

Web aplikacija za razmenu ribolovnih lokacija i evidenciju ulova. Projekat iz predmeta Distribuirani računarski sistemi 2026/2027, tim 7.

| Komponenta | Tehnologija | Folder |
|---|---|---|
| Client | React + Vite | `frontend/` |
| Engine | Python 3.9 + Flask | `backend/` |
| Database | MySQL 8 (SQLAlchemy ORM) | Docker |
| Keš | Redis 7 | Docker |

## Pokretanje (Windows, PowerShell)

Potrebno: Python 3.9 (pyenv), pipenv **2025.0.4** (poslednja verzija koja radi sa Python-om 3.9), **Node.js 22.12 ili noviji** (Vite 8 to zahteva; npr. Node 24 LTS), Docker Desktop.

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
python -m pip install pipenv==2025.0.4
cd backend
copy .env.example .env
python -m pipenv install
python -m pipenv run flask seed
python -m pipenv run flask run
```

Pipenv uvek pokrećemo kao `python -m pipenv ...` (iz Python-a 3.9), jer noviji pipenv traži Python 3.10+.
U Pipfile-u je `greenlet` zaključan na 3.2.4, jer novije verzije nemaju gotov paket za Windows + Python 3.9.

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
| `python -m pipenv run flask init-db` | pravi tabele koje ne postoje |
| `python -m pipenv run flask seed` | pravi tabele i dodaje test naloge i lokacije sa fotografijama |
| `python -m pipenv run flask reset-db` | **briše sve** i pravi tabele ponovo (kad se promeni postojeći model) |

Tabele se kreiraju pomoću `db.create_all()`. Ta metoda ne menja postojeće tabele, pa nakon dodavanja kolone
u postojeći model treba pokrenuti `reset-db`, a zatim `seed`.

## Test nalozi

Svi imaju lozinku `Test1234!` (definisano u `backend/app/seed.py`).

| Email | Uloga | Za šta služi |
|---|---|---|
| admin@drs.test | ADMIN | admin funkcije |
| ribolovac@drs.test | FISHERMAN | običan korisnik, šalje zahtev za autora |
| autor1@drs.test | AUTHOR | objavljuje lokacije |
| autor2@drs.test | AUTHOR | provera da autor ne može da menja tuđu lokaciju |
| autor3@drs.test do autor6@drs.test | AUTHOR | četiri dodatna autora sa ocenjenim lokacijama za rang-listu |

Za testiranje sa pravom adresom upiši je u `DEMO_EMAIL` u `backend/.env` i pokreni `flask seed`: dodaje se ribolovac sa tom adresom.
Za stvarno slanje poruka potrebno je podesiti SMTP kroz `MAIL_*` promenljive u `backend/.env`.

## Konvencije projekta

### Uloge

Vrednosti u bazi i API-ju: `FISHERMAN` (ribolovac), `AUTHOR` (autor), `ADMIN`.
Definisane u `backend/app/models/user.py` (`Role`) i `frontend/src/constants.js` (`ROLES`).
Novi korisnik je uvek `FISHERMAN`; ulogu ne bira pri registraciji.

### JWT i trenutni korisnik

- Token se šalje u headeru: `Authorization: Bearer <token>` (frontend to radi automatski, `src/api/client.js`).
- Od korisničkih podataka token sadrži samo ID (`identity=str(user.id)`), uz standardna JWT polja.
- Ulogu uvek čitamo **iz baze**, ne iz tokena, jer admin može da je promeni dok je token važeći.
- Zaštita ruta na backendu je u `backend/app/utils/auth.py`:

```python
from app.utils.auth import get_current_user, login_required, role_required
from app.models import Role

@bp.post("")
@role_required(Role.AUTHOR)
def create_location():
    user = get_current_user()
```

- Na frontendu se koriste `const { user } = useAuth()` i `<ProtectedRoute roles={[ROLES.ADMIN]}>`.

### Format odgovora

- Uspeh: JSON objekat ili lista (`user.to_dict()` i slično).
- Greška: `{"message": "Opis greške na srpskom"}` sa odgovarajućim statusom:
  400 neispravni podaci, 401 nije prijavljen, 403 nema pravo, 404 ne postoji, 409 već postoji, 429 blokiran.
- Greške validacije (400 i 409) imaju i polje `errors` sa porukama po poljima, npr.
  `{"message": "Podaci nisu ispravni.", "errors": {"email": "Email nije u ispravnom formatu."}}`;
  frontend ih prikazuje ispod odgovarajućih polja. Zajednička pravila su u `backend/app/utils/validation.py`.
- Validacija se radi **i na frontendu i na backendu**.

### Organizacija frontenda

Svaka stranica (`frontend/src/pages/`) ima jednog vlasnika. Delovi koji se ubacuju na tuđu stranicu rade se kao
zasebne komponente u `frontend/src/components/`: `AuthorRequestButton` u `Profile.jsx`, a `RatingStars`,
`FavoriteButton`, `ForecastPanel` i `Comments` u `LocationDetail.jsx`.
Stranice sa sadržajem koriste zajednički okvir `Page` (naslov, link nazad, dugmad u zaglavlju), a prazne liste `Empty`.

### Izmena profila

`PUT /api/users/me` menja samo 8 podataka profila. Polja `role`, `id`, `created_at` i lozinku server ignoriše.

Profilna slika može biti JPG ili PNG do 5 MB. Server proverava sadržaj pomoću biblioteke Pillow.
Kad se promeni `Pipfile.lock`, u folderu `backend` treba pokrenuti `python -m pipenv sync`.

Na stranici `/admin/users` administrator može da obriše drugi nalog nakon potvrde. Server zabranjuje
brisanje sopstvenog naloga i pristup korisnicima bez administratorske uloge (403).

### Testovi korisničkih funkcija

Testovi koriste MySQL 8 i simuliraju proveru crne liste tokena. Pokreću se isključivo nad praznom
bazom `drs_test` na posebnom serveru za testove. Testovi prave i uklanjaju svoje tabele.
`TEST_DATABASE_URL` je odvojen od `DATABASE_URL`. Iz foldera `backend` u PowerShell-u pokreni

```powershell
docker run --rm -d --name drs-test -e MYSQL_RANDOM_ROOT_PASSWORD=yes -e MYSQL_DATABASE=drs_test -e MYSQL_USER=drs_user -e MYSQL_PASSWORD=drs_pass -p 127.0.0.1:13307:3306 mysql:8.0
docker logs drs-test
```

Sačekaj da MySQL prijavi `ready for connections` na portu 3306. Zatim pokreni

```powershell
$env:TEST_DATABASE_URL = "mysql+mysqlconnector://drs_user:drs_pass@127.0.0.1:13307/drs_test"
python -m pipenv run python -m unittest discover -s tests -v
docker stop drs-test
Remove-Item Env:TEST_DATABASE_URL
```

Zaustavljanje uklanja privremeni kontejner i njegove privremene podatke.

### Ocene i omiljene lokacije

U folderu `backend` pokreni `python -m pipenv run flask seed` za nove tabele i primere.
Postojeći korisnici i lokacije ostaju u bazi. Za samo kreiranje tabela dovoljna je komanda
`python -m pipenv run flask init-db`. Reset baze nije potreban.

- `POST /api/locations/<id>/rating` očekuje JSON `{"value": 4}`. Dozvoljeni su celi brojevi od 1 do 5.
  Autor svoje lokacije dobija 403. Složeni primarni ključ `(user_id, location_id)` obezbeđuje
  jednu ocenu po korisniku i lokaciji. SQLAlchemy koristi MySQL `ON DUPLICATE KEY UPDATE`
  da nova ocena zameni prethodnu u jednom upitu.
- `POST` i `DELETE` na `/api/locations/<id>/favorite` dodaju i uklanjaju lokaciju iz omiljenih.
  Ponovljeni zahtev daje isto stanje. `GET /api/users/me/favorites` vraća samo lokacije
  trenutnog korisnika, dostupne na stranici `/favorites`. Dodavanje u omiljene je odvojeno
  od praćenja ulova.
- Lista `GET /api/locations` uz svaku lokaciju vraća `average_rating` i `rating_count`.
- Detalji lokacije sadrže `average_rating`, `rating_count`, `my_rating`, `favorite_count`
  i `is_favorite`. Prosek se računa iz svih važećih ocena i zaokružuje na dve decimale.
  Bez ocena je `null`. Lični podaci o oceni i omiljenim lokacijama zavise od prijavljenog
  korisnika, pa taj odgovor ne treba deliti između korisnika u kešu.
- Za probu se prijavi kao `ribolovac@drs.test`, otvori „Uvac“, izaberi ocenu i dodaj
  lokaciju u omiljene. Osveži stranicu i proveri listu „Omiljene“. Na nalogu `autor2@drs.test`
  za istu lokaciju vidi se prosek bez mogućnosti ocenjivanja.

### WebSocket

`/ws/admin?token=<JWT>` proverava token, ADMIN ulogu i crnu listu tokena (odjavljen token ne može da otvori vezu).

### Nazivi tabela

Množina, engleski, snake_case: `users`, `locations`, `ratings`, `favorites`, `comments`, `author_requests`, `catches`, `follows`.
Strani ključevi: `user_id`, `location_id`. Svaki novi model dodati u `backend/app/models/__init__.py`.

### Slike

Čuvaju se u bazi kao BLOB (`MEDIUMBLOB`, do 16 MB), uz kolonu za mimetype.
Upload: `multipart/form-data`, polje `image`, maksimalno 5 MB. Prikaz: `GET .../image` vraća sliku.

Slika lokacije je obavezna. `POST /api/locations` i `PUT /api/locations/<id>` primaju `multipart/form-data`
sa poljima `data` (JSON sa podacima lokacije) i `image`, pa se podaci i slika čuvaju zajedno ili nikako.
Pri izmeni polje `image` može da se izostavi (tada ostaje postojeća slika), a prihvata se i običan JSON.

### Keš

Zajedničke funkcije za keš u Redis-u su u `backend/app/utils/cache.py`: `cache_get`, `cache_set` (uvek sa TTL-om) i
`invalidate_rankings`, koja briše rang-liste i zove se posle `db.session.commit()`. U keš idu samo podaci koji su
isti za sve korisnike.

### Profil autora i rang-lista

Do profila vodi ime autora na kartici lokacije, u detaljima lokacije i na listi „Top autori“.
Profil je javan i prikazuje ime, prezime, sliku, datum pridruživanja, broj lokacija, prosečnu
ocenu, rekord i kartice objavljenih lokacija. Zapisi o adresi, imejlu i datumu rođenja su privatni.

Ocena autora je srednja vrednost prosečnih ocena njegovih ocenjenih lokacija. Svaka ocenjena
lokacija ima jednaku težinu. Lokacije bez ocena se izostavljaju. Ako autor nema nijednu ocenjenu
lokaciju, ocena na profilu je `null` i autor nema plasman. Kod iste ocene prednost ima autor sa
više ocenjenih lokacija, zatim sa manjim ID-jem. Zaokruživanje na dve decimale je za prikaz.
Rekord je najteža riba ulovljena na nekoj od autorovih lokacija, bez obzira na to ko ju je
upecao. Kod iste težine prednost ima duža riba, zatim ulov sa manjim ID-jem.

Pet najbolje ocenjenih autora čuva se u Redis-u pod ključem `cache:top_authors` do 10 minuta.
TTL ograničava trajanje rezultata ako izostane invalidacija. Upis rang-liste prati verziju
`cache:rankings_version` da upit započet pre invalidacije ne bi ponovo upisao staru listu.
Posle uspešnog upisa ocene, promene omiljenih, promene imena ili slike i brisanja korisnika
brišu se oba ključa rang-listi. Kada je Redis keš nedostupan, javna rang-lista se čita iz baze.

### Prognoza za ribolov

`GET /api/locations/<id>/forecast` vraća trenutne uslove (`current`), pet dana sa ocenom (`days`), vreme preuzimanja
(`updated_at`) i oznaku `stale`. Podaci su sa [Open-Meteo](https://open-meteo.com/en/docs) API-ja, bez ključa.
Adresa je u `WEATHER_API_URL` u `backend/.env`; pogrešna adresa simulira kvar API-ja.

Redosled u `backend/app/routes/weather.py`:

1. sveža prognoza iz keša, ako postoji
2. poziv API-ja, ako ga circuit breaker dozvoljava, zatim ocena dana i upis u keš
3. ako nova prognoza ne uspe, poslednja sačuvana sa `stale: true`; na stranici se prikazuje vreme podataka
4. ako nema ni nje, 503 `Prognoza trenutno nije dostupna.`; ostatak stranice lokacije radi normalno

| Šta | Vrednost | Razlog |
|---|---|---|
| `cache:weather:fresh:<lat>:<lon>` | TTL 30 min | prognoza se ne menja često, a trenutni uslovi ostaju dovoljno tačni |
| `cache:weather:last:<lat>:<lon>` | TTL 24 h | rezerva dok API ne radi; starija prognoza više nije korisna |
| Timeout | 3 s povezivanje, 5 s bez novih podataka, 10 s ukupno | korisnik ne čeka dugo kad je API spor |

Ključ sadrži koordinate, pa se posle izmene položaja lokacije stara prognoza više ne koristi.

**Circuit breaker** (`backend/app/utils/circuit_breaker.py`) čuva stanje u Redis-u, u ključu `weather:cb:state`:

| Stanje | Šta se dešava | Prelaz |
|---|---|---|
| `CLOSED` | API se poziva normalno | posle 3 uzastopne greške u `OPEN` |
| `OPEN` | API se ne poziva, odmah se vraća rezerva | posle 60 s, pri sledećem zahtevu, u `HALF_OPEN` |
| `HALF_OPEN` | propušta se jedan probni poziv | uspeh u `CLOSED`, greška u `OPEN` |

Greška je istek vremena, prekid veze, odgovor 5xx, 429 (previše zahteva) ili neispravan odgovor. Ostali odgovori 4xx se
ne broje, jer znače da API radi. Tri greške razlikuju kvar od pojedinačnog prekida, a 60 sekundi daje API-ju vremena da
se oporavi. Odgovor je ispravan samo ako su sve vrednosti brojevi i ako postoje podaci za svih pet dana; sat bez podatka se
preskače.

Svaki poziv dobija dozvolu, redni broj stanja u kom je krenuo (`weather:cb:generation`). Broj se povećava pri svakoj promeni
stanja, pa rezultat koji stigne posle promene ne utiče na novo stanje. Čitanje i upis su jedna Redis transakcija
(`WATCH/MULTI/EXEC`), da dva istovremena zahteva ne bi dobila probni poziv. Ključ `weather:cb:wait` zabranjuje nove pozive:
60 s posle otvaranja, a tokom probnog poziva 15 s, što je duže od najdužeg poziva (10 s).

Biblioteka `requests` ograničava pojedinačna čekanja, ali ne i ceo poziv, pa spor odgovor može da traje neograničeno. Zato
se poziv izvršava u zasebnom procesu, koji se gasi po isteku 10 s. Time se prekida i sama veza sa API-jem.

**Ocena povoljnosti** (`backend/app/utils/suitability.py`) računa se za svaki dan, od 0 do 100:

| Parametar | Težina | 100 poena | 0 poena |
|---|---|---|---|
| Srednja temperatura | 40% | od 12 do 22 °C | -5 °C i niže, 35 °C i više |
| Najjači vetar u toku dana | 35% | do 10 km/h | 40 km/h i više |
| Promena pritiska u toku dana | 25% | do 2 hPa | 12 hPa i više |

Između granica poeni se menjaju ravnomerno. Primer: 14 °C, vetar 22 km/h i promena 6 hPa daju
0,40 × 100 + 0,35 × 60 + 0,25 × 60 = 76. Temperatura ima najveću težinu jer najviše utiče na aktivnost ribe, vetar
određuje koliko je pecanje izvodljivo, a nagla promena pritiska smanjuje apetit ribe.
Kategorije: 0–39 `POOR` (nepovoljno), 40–69 `MODERATE` (umereno), 70–100 `GOOD` (povoljno). Preporuka zavisi od
kategorije i parametra sa najmanje poena, ako ih ima ispod 70.

Dani se ocenjuju van procesa servera, kroz `multiprocessing.Pool(2)`, sa čekanjem najviše 15 sekundi.
U ispisu servera uz svaku ocenu stoji PID procesa koji ju je izračunao.

### Brisanje korisnika

Kad admin obriše korisnika, brišu se i svi njegovi podaci: lokacije (sa njihovim ulovima, ocenama, omiljenima,
praćenjima i komentarima), njegovi ulovi, ocene, omiljene, praćenja, komentari i zahtevi za autora (`ondelete="CASCADE"`).
Time baza ostaje konzistentna, bez zapisa koji upućuju na obrisanog korisnika.

### Administratorska statistika i PDF izveštaj

Na stranici `/admin/report` administrator vidi ukupan broj autora, ribolovaca, lokacija i
zabeleženih ulova. U PDF-u ukupno korisnika znači zbir autora i ribolovaca. PDF sadrži i pet
najbolje ocenjenih autora, datum izrade (vreme u Srbiji) i najčešće ulovljenu vrstu. Ako je više vrsta
zastupljeno podjednako, prikazuje se prva po nazivu. Bez ulova ili ocena izveštaj prikazuje
odgovarajuću poruku.

Flask čita sve podatke iz MySQL-a pri svakom preuzimanju i oslobađa vezu sa bazom pre izrade.
Proces pokrenut sa `multiprocessing.get_context("spawn").Process` dobija običan rečnik.
ReportLab koristi `assets/DejaVuSans.ttf` za slova š, č, ć, ž i đ. Proces vraća PDF kroz
`Queue`. Server čita sadržaj iz reda sa rokom od 30 sekundi, pa tek onda čeka kraj procesa.
Rok je dovoljan za kratak izveštaj i ograničava čekanje kada nastane greška. PID procesa za PDF
i PID servera vide se u ispisu servera.

Preuzimanje koristi Axios sa `responseType: "blob"` i postojećim JWT interceptorom. Prijavljeni
korisnici sa ulogom autora ili ribolovca dobijaju 403 na obe administratorske rute.

### API rute

| Metoda | Ruta | Ko |
|---|---|---|
| POST | `/api/auth/register` | svi |
| POST | `/api/auth/login` | svi |
| POST | `/api/auth/logout` | prijavljen |
| GET | `/api/auth/me` | prijavljen |
| GET / PUT | `/api/users/me` | prijavljen |
| PUT / DELETE | `/api/users/me/image` | prijavljen |
| GET | `/api/users/<id>/image` | prijavljen |
| GET | `/api/admin/users` | ADMIN |
| DELETE | `/api/admin/users/<id>` | ADMIN |
| POST | `/api/locations/<id>/rating` | prijavljen, ne vlasnik |
| POST / DELETE | `/api/locations/<id>/favorite` | prijavljen |
| GET | `/api/users/me/favorites` | prijavljen |
| POST | `/api/author-requests` | FISHERMAN |
| GET | `/api/author-requests/me` | prijavljen |
| GET | `/api/author-requests` | ADMIN |
| POST | `/api/author-requests/<id>/approve` | ADMIN |
| POST | `/api/author-requests/<id>/reject` | ADMIN |
| WS | `/ws/admin?token=<JWT>` | ADMIN |
| GET | `/api/locations/<id>/comments` | prijavljen |
| POST | `/api/locations/<id>/comments` | FISHERMAN, AUTHOR |
| DELETE | `/api/locations/<id>/comments/<comment_id>` | autor komentara, ADMIN |
| GET | `/api/locations/<id>/comments/<comment_id>/image` | prijavljen |
| GET | `/api/locations` | prijavljen |
| GET | `/api/locations/<id>` | prijavljen |
| POST | `/api/locations` | AUTHOR |
| PUT / DELETE | `/api/locations/<id>` | vlasnik |
| GET / PUT | `/api/locations/<id>/image` | GET svi, PUT vlasnik |
| GET | `/api/locations/<id>/forecast` | prijavljen |
| GET | `/api/authors/<id>` | svi |
| GET | `/api/authors/<id>/image` | svi |
| GET | `/api/authors/top` | svi |
| GET | `/api/admin/stats` | ADMIN |
| GET | `/api/admin/report` | ADMIN |

## Autentifikacija: izabrane vrednosti i obrazloženje

Specifikacija ne propisuje trajanje tokena ni TTL vrednosti u Redis-u. Izabrane vrednosti i razlozi za njih:

| Šta | Vrednost | Gde |
|---|---|---|
| Trajanje JWT tokena | 60 min | `JWT_ACCESS_MINUTES` u `backend/.env` |
| Dozvoljeni neuspeli pokušaji | 3 | `MAX_FAILED_LOGINS` u `backend/app/routes/auth.py` |
| Brojač neuspelih pokušaja | Redis `login_fail:<email>`, TTL 900 s (15 min) | isto |
| Blokada prijave | Redis `login_block:<email>`, TTL 900 s (15 min) | `BLOCK_SECONDS` |
| Crna lista posle odjave | Redis `jwt_blacklist:<jti>`, TTL = preostalo trajanje tokena | `/api/auth/logout` |

**JWT, 60 minuta.** Kraći token je bezbedniji (ukraden token brže prestaje da važi), a duži je udobniji jer
korisnik ređe mora ponovo da se prijavi. Sat vremena je dovoljno za uobičajen rad u aplikaciji, a nije predugo.
Ne koristimo refresh token da bi sistem ostao jednostavan: kad token istekne, server vrati 401,
frontend obriše token i pošalje korisnika na prijavu. Od korisničkih podataka token sadrži samo ID (uz standardna JWT polja, poput `exp` i `jti`), a ulogu uvek čitamo
iz baze, jer admin može da je promeni dok je token još važeći.

**3 pokušaja i blokada 15 minuta.** Tri pokušaja ostavljaju mesta za slučajnu grešku u kucanju, a blokada od
15 minuta usporava pogađanje lozinke, a da korisnik ne čeka predugo. Posle trećeg neuspešnog pokušaja,
dok brojač važi, prijava se blokira na 15 minuta.
- Brojač je po emailu i važi 15 minuta od prvog promašaja. Posle toga sam ističe, pa stari promašaji ne ostaju zauvek.
- Na treći promašaj pravi se ključ blokade sa TTL-om od 15 minuta, a brojač se briše.
  Kad ključ istekne, Redis ga sam obriše i prijava je ponovo moguća. Ne treba nam nikakav posao koji "odblokira" naloge.
- Blokada se proverava pre lozinke, pa tokom blokade ni tačna lozinka ne pomaže. Server vraća 429 i broj sekundi do kraja blokade.
- Uspešna prijava briše brojač.
- Za pogrešan email i pogrešnu lozinku poruka je ista ("Pogrešan email ili lozinka."), da se ne bi moglo saznati
  koji emailovi postoje u sistemu. Zato se brojač vodi i za email koji ne postoji.

**Odjava i crna lista.** JWT se ne može "povući" sa servera, pa pri odjavi upisujemo njegov `jti` (jedinstveni ID tokena)
u Redis. Svaki zaštićeni zahtev proverava da li je token na crnoj listi. TTL ključa je jednak vremenu koje je tokenu
ostalo do isteka (zaokruženo naviše). Posle toga token ionako ne važi, pa Redis sam briše ključ. Stari zapisi automatski ističu, pa se ne gomilaju trajno.

**Lozinke** se čuvaju samo kao heš (`werkzeug.security`, scrypt), nikad kao tekst. Pravila: 8 do 128 karaktera,
bar jedno slovo i bar jedna cifra. Ista pravila proveravaju i frontend (`frontend/src/utils/validation.js`)
i backend (`backend/app/utils/validation.py`).

### Zahtevi za autora i komentari

- Ribolovac može imati najviše jedan zahtev na čekanju (`PENDING`).
- Administrator odobrava zahtev ili ga odbija uz obavezan razlog do 2000 karaktera.
- Novi zahtevi se administratoru prikazuju uživo preko WebSocket-a.
- WebSocket proverava JWT, ulogu, istek tokena i crnu listu u Redis-u.
- Mejl se šalje preko SMTP-a iz zasebnog procesa (`multiprocessing.Process`), pa HTTP zahtev ne čeka kraj slanja.
- SMTP podaci se podešavaju isključivo u `backend/.env`. Za Gmail se koristi App Password.
- Test nalozi na domenu `@drs.test` ne primaju mejlove. Za proveru sa pravom adresom služi `DEMO_EMAIL`.
- Komentar ima naslov do 150 karaktera, tekst do 10000 karaktera i opcionu JPG ili PNG sliku do 5 MB.
- Komentare dodaju ribolovci i autori, uz validaciju na frontendu i backendu.
- Mejl autoru lokacije o novom komentaru još nije implementiran.
- WebSocket konekcije se čuvaju u memoriji jednog Flask procesa.

## Git tok rada

- Svaka celina se radi na svojoj grani: `feature/auth`, `feature/users`, `feature/author-requests`, `feature/locations`.
- Pre početka rada: `git checkout main`, `git pull`, pa `git checkout feature/...` i `git merge main`.
- Kad je celina gotova i testirana, spaja se u `main` (pull request ili merge), a ostali povuku `main`.
- Fajl `.env` se **nikad** ne commit-uje (lozinke, ključevi); u repozitorijum ide samo `.env.example`.
