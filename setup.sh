#!/bin/bash

echo "🚀 Setting up Streamoid API..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Check if .env file exists
if [ ! -f .env ]; then
    echo "📝 Creating .env file..."
    cat > .env << EOF
DATABASE_URL="postgresql://username:password@localhost:5432/streamoid?schema=public"
EOF
    echo "⚠️  Please update the DATABASE_URL in .env file with your PostgreSQL credentials"
else
    echo "✅ .env file already exists"
fi

# Generate Prisma client
echo "🔧 Generating Prisma client..."
npm run db:generate

echo "✅ Setup complete!"
echo ""
echo "📋 Next steps:"
echo "1. Update DATABASE_URL in .env file"
echo "2. Run 'npm run db:push' to create database schema"
echo "3. Run 'npm run dev' to start the development server"
echo ""
echo "🐳 For Docker setup:"
echo "1. Run 'docker-compose up -d'"
echo ""
echo "🧪 To run tests:"
echo "1. Run 'npm test'"
