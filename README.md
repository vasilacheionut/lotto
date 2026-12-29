# Lotto 90 Italia

Aplicație PHP pentru consultarea și analiza istoricului extragerilor Lotteria 90 Italia.

Proiectul permite vizualizarea extragerilor, filtrarea rezultatelor pe ruote, calcularea frecvențelor pentru combinații de 1-5 numere, verificarea numerelor extrase și configurarea ruotei preferate pentru utilizatori autentificați.

> Proiectul este informativ și nu oferă garanții sau predicții pentru jocurile de noroc.

## Funcționalități

- istoric complet al extragerilor pe ruote;
- filtrare și paginare a rezultatelor;
- statistici și frecvențe pentru combinații de 1, 2, 3, 4 și 5 numere;
- verificarea câte numere apar în intervalul configurat;
- ruote: Bari, Cagliari, Firenze, Genova, Milano, Napoli, Nazionale, Palermo, Roma, Torino și Venezia;
- înregistrare, autentificare și profil utilizator;
- panou de administrare pentru utilizatorii cu rol de administrator;
- calcularea și regenerarea tabelelor derivate de frecvență.

## Tehnologii

- PHP 7.3+;
- MySQL sau MariaDB;
- mysqli;
- HTML5, CSS și Bootstrap 4;
- Font Awesome.

Nu este necesar Composer și proiectul nu folosește un framework PHP.

## Cerințe

- PHP cu extensia `mysqli`;
- MySQL sau MariaDB;
- un server web Apache/Nginx;
- acces local la proiect.

## Configurare

### 1. Clonare

```bash
git clone https://github.com/vasilacheionut/lotto.git
cd lotto
```

### 2. Configurarea bazei de date Lotto

Configurarea implicită din [`config.php`](config.php) folosește:

```php
SERVERNAME = localhost
USERNAME   = root
PASSWORD   = ''
DBNAME     = lotto_90_Italia
```

Modifică aceste valori dacă MySQL rulează cu alte credențiale.

Crează baza și importă dump-urile în ordinea acestora:

```bash
mysql -u root -p < SQL_lotto_90_Italia/_db_00_schema.sql

cd SQL_lotto_90_Italia
for file in \
  _db_01_istoric.sql \
  _db_02_iistoric_filtrat_5.sql \
  _db_03_iistoric_filtrat_4.sql \
  _db_04_iistoric_filtrat_3.sql \
  _db_05_iistoric_filtrat_2.sql \
  _db_06_iistoric_filtrat_1.sql \
  _db_07_numere_lotto.sql \
  _db_08_lista_ruote.sql \
  _db_09_update.sql \
  _db_10_ruota_selectata.sql \
  _rt_01_ruota_aparitii_5.sql \
  _rt_02_ruota_aparitii_4.sql \
  _rt_03_ruota_aparitii_3.sql \
  _rt_04_ruota_aparitii_2.sql \
  _rt_05_ruota_aparitii_1.sql \
  _rt_06_ruota_selectata_arhiva.sql \
  distanta_valoare_cifre.sql
do
  mysql -u root -p lotto_90_Italia < "$file"
done
```

Fișierul combinat `SQL_lotto_90_Italia/database.sql` începe cu o referință la `lotto90all` și nu este sincronizat cu numele bazei configurate în aplicație. Folosește fișierele individuale de mai sus sau adaptează numele bazei înainte de import.

### 3. Configurarea utilizatorilor

[`model/usersapp.sql`](model/usersapp.sql) creează o bază separată numită `usersapp`. Pentru o instalare care păstrează toate tabelele într-o singură bază, importați structura și datele utilizatorilor în baza `lotto_90_Italia` și păstrați `USE lotto_90_Italia` în loc de `USE usersapp`.

Administratorul implicit din dump are parola stocată ca hash SHA-256; se recomandă schimbarea parolei și a credențialelor înainte de utilizarea în producție.

### 4. Pornire

Din directorul proiectului:

```bash
php -S 127.0.0.1:8080
```

Apoi deschide `http://127.0.0.1:8080`.

Poți utiliza și Apache/XAMPP/WAMP prin plasarea proiectului în directorul public al serverului web.

## Utilizare

- pagina principală afișează ultimele înregistrări din arhivă;
- `Archivio` permite navigarea paginată în istoricul extragerilor;
- `Ruota` afișează datele pentru ruota selectată;
- secțiunea `Frequenze` oferă combinații de 1-5 numere;
- `Verifica` verifică câte numere dintr-o combinație apar într-o extragere;
- utilizatorii autentificați își pot selecta ruota preferată din `Configura Ruota`;
- utilizatorii cu rol de administrator pot accesa managementul utilizatorilor și regenerarea datelor din `Aggiorna`.

## Structura proiectului

```text
lotto/
├── assets/                 CSS personalizat
├── database/               clasa de conexiune MySQLi
├── model/                  modelele și operațiile de bază de date
├── profiles/               imagini de profil
├── SQL_lotto_90_Italia/    dump-uri SQL și scripturi de generare
├── config.php              configurarea aplicației
├── header.php              layout și navigare
├── index.php               pagina principală
└── *.php                   paginile aplicației
```

## Note de dezvoltare

- proiectul folosește șabloane PHP incluse direct, fără sistem de routing;
- șabloanele Bootstrap și Font Awesome sunt încărcate din CDN;
- conexiunile și interogările sunt centralizate în `database/database.php`;
- utilizarea unor interogări dinamice cu date din utilizatori necesită verificări suplimentare și parametri prepared statements înainte de expunerea publică;
- parolele sunt tratate cu SHA-256 în implementarea curentă; pentru medii noi se recomandă `password_hash()` și `password_verify()`.
