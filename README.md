# Streamoid - Product Management API

A robust REST API for managing product data with CSV upload, listing, and search capabilities. Built with Node.js, Express, TypeScript, and Prisma with PostgreSQL.

## 🚀 Features

- **CSV Upload**: Upload and validate product data from CSV files
- **Product Listing**: Paginated product listing with sorting
- **Advanced Search**: Filter products by brand, color, and price range
- **Data Validation**: Comprehensive validation rules for product data
- **Database Integration**: PostgreSQL with Prisma ORM
- **Testing**: Comprehensive unit tests with Jest
- **Docker Support**: Easy deployment with Docker and Docker Compose

## 📋 API Endpoints

### 1. Health Check

**GET** `/health`

Returns the health status of the API.

**Response:**

```
OK
```

---

### 2. Upload CSV File

**POST** `/upload`

Upload a CSV file containing product data.

**Request:**

- **Content-Type**: `multipart/form-data`
- **Field**: `file` (CSV file)

**CSV Format:**

```csv
sku,name,brand,color,mrp,price,quantity
SKU001,Wireless Headphones,Sony,Black,5000,4500,100
SKU002,Gaming Mouse,Logitech,Red,2500,2200,50
```

**Validation Rules:**

- All required fields must be present: `sku`, `name`, `brand`, `mrp`, `price`
- `price` must be ≤ `mrp`
- `quantity` must be ≥ 0
- `sku` must be unique

**Response:**

```json
{
  "success": true,
  "message": "File processed successfully",
  "summary": {
    "totalRows": 10,
    "validRows": 8,
    "invalidRows": 2
  },
  "validProducts": [
    {
      "sku": "SKU001",
      "name": "Wireless Headphones",
      "brand": "Sony",
      "color": "Black",
      "mrp": 5000,
      "price": 4500,
      "quantity": 100
    }
  ],
  "invalidRows": [
    {
      "row": { "sku": "SKU002", ... },
      "errors": ["Row 2: Price (5500) cannot be greater than MRP (5000)"]
    }
  ]
}
```

---

### 3. List Products

**GET** `/products`

Retrieve paginated list of all products.

**Query Parameters:**

- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 10, max: 100)

**Example:**

```
GET /products?page=2&limit=5
```

**Response:**

```json
{
  "success": true,
  "data": {
    "products": [
      {
        "id": 1,
        "sku": "SKU001",
        "name": "Wireless Headphones",
        "brand": "Sony",
        "color": "Black",
        "mrp": 5000,
        "price": 4500,
        "quantity": 100,
        "createdAt": "2024-01-15T10:30:00.000Z"
      }
    ],
    "total": 25,
    "page": 2,
    "limit": 5,
    "totalPages": 5
  }
}
```

---

### 4. Search Products

**GET** `/products/search`

Search products with various filters.

**Query Parameters:**

- `brand` (optional): Filter by brand name (case-insensitive)
- `color` (optional): Filter by color (case-insensitive)
- `minPrice` (optional): Minimum price filter
- `maxPrice` (optional): Maximum price filter
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 10, max: 100)

**Examples:**

Search by brand:

```
GET /products/search?brand=Sony
```

Search by color:

```
GET /products/search?color=Black
```

Search by price range:

```
GET /products/search?minPrice=1000&maxPrice=5000
```

Combined search:

```
GET /products/search?brand=Sony&color=Black&minPrice=1000&maxPrice=5000&page=1&limit=10
```

**Response:**

```json
{
  "success": true,
  "data": {
    "products": [
      {
        "id": 1,
        "sku": "SKU001",
        "name": "Wireless Headphones",
        "brand": "Sony",
        "color": "Black",
        "mrp": 5000,
        "price": 4500,
        "quantity": 100,
        "createdAt": "2024-01-15T10:30:00.000Z"
      }
    ],
    "total": 3,
    "page": 1,
    "limit": 10,
    "totalPages": 1,
    "filters": {
      "brand": "Sony",
      "color": "Black",
      "minPrice": 1000,
      "maxPrice": 5000
    }
  }
}
```

## 🛠️ Setup and Installation

### Prerequisites

- Node.js 18+
- PostgreSQL 13+
- npm or yarn

### Local Development

1. **Clone the repository:**

   ```bash
   git clone <repository-url>
   cd streamoid
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Set up environment variables:**
   Create a `.env` file in the root directory:

   ```env
   DATABASE_URL="postgresql://username:password@localhost:5432/streamoid?schema=public"
   ```

4. **Set up the database:**

   ```bash
   # Generate Prisma client
   npm run db:generate

   # Push schema to database
   npm run db:push
   ```

5. **Start the development server:**
   ```bash
   npm run dev
   ```

The API will be available at `http://localhost:3000`

### Docker Setup

1. **Using Docker Compose (Recommended):**

   ```bash
   # Start all services (app + database)
   docker-compose up -d

   # View logs
   docker-compose logs -f

   # Stop services
   docker-compose down
   ```

2. **Using Docker only:**

   ```bash
   # Build the image
   docker build -t streamoid-api .

   # Run with environment variables
   docker run -p 3000:3000 \
     -e DATABASE_URL="postgresql://username:password@host:5432/streamoid" \
     streamoid-api
   ```

## 🧪 Testing

Run the test suite:

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm test -- --coverage
```

### Test Coverage

- CSV parsing and validation logic
- Database operations (mocked)
- API endpoints and error handling
- Search and filter functionality

## 📁 Project Structure

```
streamoid/
├── prisma/
│   └── schema.prisma          # Database schema
├── tests/
│   ├── database.test.ts       # Database layer tests
│   ├── server.test.ts         # API endpoint tests
│   └── utils.test.ts          # Utility function tests
├── utils/
│   └── index.ts               # Validation and utility functions
├── database.ts                # Database operations
├── server.ts                  # Main server file
├── sample-products.csv        # Sample CSV for testing
├── Dockerfile                 # Docker configuration
├── docker-compose.yml         # Docker Compose setup
└── package.json               # Dependencies and scripts
```

## 🔧 Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build the application
- `npm start` - Start production server
- `npm test` - Run tests
- `npm run test:watch` - Run tests in watch mode
- `npm run db:generate` - Generate Prisma client
- `npm run db:push` - Push schema to database
- `npm run db:migrate` - Create and run migrations

## 🐳 Docker Commands

```bash
# Development with Docker Compose
docker-compose up -d

# View logs
docker-compose logs -f app
docker-compose logs -f postgres

# Stop and remove containers
docker-compose down

# Rebuild and restart
docker-compose up --build -d

# Access database
docker-compose exec postgres psql -U postgres -d streamoid
```

## 📊 Database Schema

The `Product` model includes:

- `id`: Auto-increment primary key
- `sku`: Unique product SKU
- `name`: Product name
- `brand`: Product brand
- `color`: Product color (optional)
- `mrp`: Maximum Retail Price
- `price`: Selling price
- `quantity`: Available quantity
- `createdAt`: Timestamp

## 🚨 Error Handling

The API returns consistent error responses:

```json
{
  "success": false,
  "error": "Error message description"
}
```

Common HTTP status codes:

- `200`: Success
- `400`: Bad Request (validation errors)
- `500`: Internal Server Error

## 🔒 Security Features

- File type validation (CSV only)
- File size limits (10MB max)
- Input sanitization and validation
- SQL injection prevention (Prisma ORM)
- Non-root Docker user

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Run the test suite
6. Submit a pull request

## 📝 License

This project is licensed under the ISC License.

## 🆘 Troubleshooting

### Common Issues

1. **Database connection errors:**

   - Verify DATABASE_URL in .env file
   - Ensure PostgreSQL is running
   - Check database credentials

2. **Prisma client errors:**

   - Run `npm run db:generate`
   - Ensure database schema is up to date

3. **CSV upload errors:**

   - Verify CSV format matches expected headers
   - Check file size (max 10MB)
   - Ensure all required fields are present

4. **Docker issues:**
   - Check if ports 3000 and 5432 are available
   - Verify Docker and Docker Compose are installed
   - Check container logs: `docker-compose logs`


TEST COMMANDS
curl -s http://localhost:3000/products | jq .

# Search by brand
curl -s "http://localhost:3000/products/search?brand=Sony" | jq .

# Search by price range
curl -s "http://localhost:3000/products/search?minPrice=1000&maxPrice=5000" | jq .

# Upload more data
curl -X POST -F "file=@your-file.csv" http://localhost:3000/upload | jq .