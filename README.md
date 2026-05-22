# 🚜 AgroMarket

Маркетплейс поддержанной сельскохозяйственной техники для частных пользователей и малых хозяйств.

**Стек:** React + Node.js/Express + PostgreSQL + Docker

---

## 📋 Содержание

- [Быстрый старт](#-быстрый-старт)
- [Архитектура](#-архитектура)
- [База данных](#-база-данных)
- [API](#-api)
- [Функционал](#-функционал)
- [Безопасность](#-безопасность)
- [Разработка без Docker](#-разработка-без-docker)

---

## 🚀 Быстрый старт

### Требования
- Docker 24+
- Docker Compose 2.x

### Запуск

```bash
git clone <repo>
cd agro-market
docker-compose up --build
```

Приложение поднимается автоматически:

| Сервис     | URL                        |
|------------|----------------------------|
| Frontend   | http://localhost:3000      |
| Backend API| http://localhost:4000/api  |
| PostgreSQL | localhost:5432             |

### Учётные данные по умолчанию

| Роль  | Email                    | Пароль    |
|-------|--------------------------|-----------|
| Admin | admin@agromarket.local   | Admin123! |

---

## 🏗️ Архитектура

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│    Frontend     │────▶│    Backend      │────▶│   PostgreSQL    │
│  React + Vite   │     │  Node.js/Express│     │    Database     │
│  port: 3000     │     │  port: 4000     │     │  port: 5432     │
└─────────────────┘     └─────────────────┘     └─────────────────┘
        nginx                                       volumes:
   (SPA + proxy)                                  postgres_data
                                                  uploads_data
```

### Структура проекта

```
agro-market/
├── docker-compose.yml
├── .env.example
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── migrations/
│   │   └── init.sql              # Schema + seed data
│   └── src/
│       ├── index.js              # Express entry point
│       ├── config/
│       │   ├── db.js             # PostgreSQL pool
│       │   └── logger.js         # Winston logger
│       ├── middleware/
│       │   ├── auth.js           # JWT verify + RBAC
│       │   ├── validate.js       # express-validator helpers
│       │   └── upload.js         # Multer (images)
│       ├── services/
│       │   ├── authService.js    # register / login / tokens
│       │   ├── listingService.js # CRUD + search
│       │   ├── priceService.js   # Fair price calculator
│       │   ├── advisorService.js # Rule-based equipment advisor
│       │   └── notificationService.js # Email subscriptions
│       ├── controllers/
│       │   ├── authController.js
│       │   ├── listingController.js
│       │   ├── featureController.js
│       │   └── adminController.js
│       └── routes/
│           └── index.js
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx               # Router + protected routes
        ├── index.css             # Earthy agrarian theme
        ├── utils/api.js          # Axios + token refresh
        ├── store/authStore.js    # Zustand auth state
        ├── components/
        │   ├── common/Layout.jsx
        │   └── listings/
        │       ├── ListingCard.jsx
        │       ├── ListingFilters.jsx
        │       └── ListingForm.jsx
        └── pages/
            ├── HomePage.jsx
            ├── ListingPage.jsx
            ├── CreateListingPage.jsx
            ├── EditListingPage.jsx
            ├── LoginPage.jsx
            ├── RegisterPage.jsx
            ├── ProfilePage.jsx
            ├── AdvisorPage.jsx
            ├── FavoritesPage.jsx
            ├── SubscriptionsPage.jsx
            └── AdminPage.jsx
```

---

## 🗄️ База данных

### Таблицы

| Таблица             | Назначение                                 |
|---------------------|--------------------------------------------|
| `roles`             | guest / user / admin                       |
| `users`             | Пользователи (UUID PK, bcrypt пароль)      |
| `refresh_tokens`    | JWT refresh tokens (SHA-256 hash)          |
| `categories`        | Категории техники (5 шт.)                  |
| `listings`          | Объявления                                 |
| `listing_specs`     | Характеристики техники (brand/model/year…) |
| `listing_images`    | Фотографии объявления                      |
| `condition_checklist` | Чек-лист состояния техники               |
| `price_history`     | История цен (для калькулятора)             |
| `subscriptions`     | Email-подписки на поиск                    |
| `favorites`         | Избранные объявления пользователей         |
| `advisor_rules`     | Правила подбора техники                    |

### Категории

| Slug           | Название             |
|----------------|----------------------|
| mini-tractors  | Мини-тракторы        |
| motoblocks     | Мотоблоки            |
| mini-excavators| Мини-экскаваторы     |
| attachments    | Навесное оборудование|
| other          | Прочее               |

---

## 📡 API

### Аутентификация

```
POST /api/auth/register    — регистрация
POST /api/auth/login       — вход
POST /api/auth/refresh     — обновление access token
POST /api/auth/logout      — выход
GET  /api/auth/me          — текущий пользователь
```

### Объявления

```
GET    /api/listings                — список (фильтры + пагинация)
GET    /api/listings/my             — мои объявления
GET    /api/listings/favorites      — избранное
GET    /api/listings/:id            — детали
POST   /api/listings                — создать (auth)
PUT    /api/listings/:id            — обновить (auth, owner)
DELETE /api/listings/:id            — удалить (auth, owner)
POST   /api/listings/:id/images     — загрузить фото (multipart)
DELETE /api/listings/images/:imgId  — удалить фото
POST   /api/listings/:id/favorite   — добавить/убрать из избранного
```

#### Параметры фильтрации GET /api/listings

```
?category=mini-tractors
&minPrice=50000
&maxPrice=500000
&brand=Kubota
&region=Краснодар
&search=трактор
&sort=price_asc|price_desc|date_desc|views_desc
&page=1
&limit=20
```

### Категории

```
GET /api/categories    — список категорий
```

### Цены

```
GET /api/prices/fair?brand=Kubota&model=B2350&year=2018
GET /api/prices/category/:slug
GET /api/prices/dynamics?brand=Kubota&model=B2350
```

### Подбор техники

```
GET /api/advisor/recommend?tasks=plowing,transport&budget=300000&areaHa=5
GET /api/advisor/tasks    — список доступных задач
```

### Подписки

```
POST   /api/subscriptions         — создать подписку
GET    /api/subscriptions/my      — мои подписки
DELETE /api/subscriptions/:id     — удалить подписку
```

### Администрирование

```
GET   /api/admin/stats
GET   /api/admin/users
GET   /api/admin/listings
PATCH /api/admin/users/:id/toggle
PATCH /api/admin/listings/:id/status
PATCH /api/admin/listings/:id/featured
```

---

## ✨ Функционал

### Объявления
- Мультифото загрузка (до 10 фото, 5MB каждое)
- Структурированные характеристики (бренд, модель, год, моточасы, мощность)
- Ссылка на видео
- Статусы: draft / active / sold / archived

### Чек-лист состояния
Обязательная форма при создании объявления:
- Состояние двигателя (good / medium / bad)
- Гидравлика, износ, кузов, электрика, шины
- История обслуживания
- Наличие дефектов
- Автоматический `overall_score` (0–10, хранится в БД)

### Калькулятор справедливой цены
- Агрегирует цены активных объявлений по бренду/модели/году
- Показывает: среднюю цену, P25, P75, min, max
- Отображается на странице объявления

### Умный подбор техники
Rule-based система на основе таблицы `advisor_rules`:
- Ввод: тип задач, бюджет, площадь участка (га)
- Вывод: список подходящих категорий + рекомендуемые бренды
- Сортировка по `overall_score` чек-листа

### Email-уведомления
- Подписка на поиск с фильтрами (категория, цена, бренд, регион)
- Автоматическая рассылка при появлении новых объявлений
- Управление подписками в профиле

---

## 🔐 Безопасность

| Угроза         | Защита                                              |
|----------------|-----------------------------------------------------|
| SQL-инъекции   | Prepared statements (pg pool parameterized queries) |
| Пароли         | bcrypt, SALT_ROUNDS=12                              |
| Аутентификация | JWT access (15m) + refresh (7d) в БД               |
| XSS            | sanitize-html на всех текстовых полях              |
| CSRF           | Stateless JWT (не cookie)                          |
| Rate limiting  | 200 req/15min глобал, 20 req/15min на /auth        |
| Headers        | Helmet.js (CSP, HSTS, X-Frame-Options и др.)       |
| Загрузки       | Whitelist image/* MIME, UUID имена файлов          |
| RBAC           | middleware/auth.js — проверка роли на каждом роуте |

---

## 💻 Разработка без Docker

### Backend

```bash
cd backend
cp ../.env.example .env
# Заполните DATABASE_URL и другие переменные

npm install
# Применить миграции:
psql $DATABASE_URL < migrations/init.sql
# Запуск:
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev
# http://localhost:5173
```

---

## 🐳 Docker Compose детали

```yaml
services:
  postgres:   # postgres:15-alpine, volume: postgres_data
  backend:    # node:20-alpine, port 4000, volume: uploads_data
  frontend:   # nginx:alpine (built React), port 3000
```

Перезапуск только бэкенда после изменений:
```bash
docker-compose up --build backend
```

Просмотр логов:
```bash
docker-compose logs -f backend
docker-compose logs -f frontend
```

Полный сброс (включая данные):
```bash
docker-compose down -v
docker-compose up --build
```

---


---

## 🌱 Демо-данные

После запуска `docker-compose up` база заполняется тестовыми данными автоматически.

### Пользователи

| Имя | Email | Пароль | Роль |
|-----|-------|--------|------|
| Администратор | admin@agromarket.local | Admin123! | admin |
| Иван Петров | ivan@demo.ru | User1234! | user |
| Сергей Кузнецов | sergey@demo.ru | User1234! | user |
| Наталья Смирнова | natasha@demo.ru | User1234! | user |
| Дмитрий Орлов | dmitry@demo.ru | User1234! | user |

### Объявления (13 шт.)

| Категория | Кол-во | Примеры |
|-----------|--------|---------|
| Мини-тракторы | 4 | Kubota B2261, МТЗ-132Н, Kubota L2402, DW 404D |
| Мотоблоки | 4+1 | Нева МБ-2Б, Caiman Vario, Honda F720, Крот МБ-4.0 |
| Мини-экскаваторы | 2 | Kubota KX016-4, JCB 8016 CTS |
| Навесное | 2 | Погрузчик КУН, Плуг оборотный |
| Продано | 1 | Нева МБ-23С |

Также заполнены: история цен (для калькулятора справедливой цены), чек-листы состояния, избранное и подписки.

## 📧 Настройка email

Для реальной рассылки заполните в `.env`:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your@gmail.com
SMTP_PASS=your_app_password
```

Для Gmail используйте [App Password](https://myaccount.google.com/apppasswords).

Без настроенного SMTP уведомления не будут отправляться, но остальной функционал работает.
