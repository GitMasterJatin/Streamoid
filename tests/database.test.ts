import { Database } from '../database.js';

// Mock Prisma Client
const mockPrismaClient = {
    product: {
        upsert: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn()
    },
    $transaction: jest.fn(),
    $disconnect: jest.fn()
};

jest.mock('./generated/prisma', () => ({
    PrismaClient: jest.fn(() => mockPrismaClient)
}));

describe('Database', () => {
    let database: Database;

    beforeEach(() => {
        jest.clearAllMocks();
        database = new Database();
    });

    describe('insertProduct', () => {
        it('should insert a new product', async () => {
            const product = {
                sku: 'SKU001',
                name: 'Test Product',
                brand: 'Test Brand',
                color: 'Red',
                mrp: 1000,
                price: 900,
                quantity: 10
            };

            mockPrismaClient.product.upsert.mockResolvedValue(product);

            await database.insertProduct(product);

            expect(mockPrismaClient.product.upsert).toHaveBeenCalledWith({
                where: { sku: 'SKU001' },
                update: {
                    name: 'Test Product',
                    brand: 'Test Brand',
                    color: 'Red',
                    mrp: 1000,
                    price: 900,
                    quantity: 10
                },
                create: {
                    sku: 'SKU001',
                    name: 'Test Product',
                    brand: 'Test Brand',
                    color: 'Red',
                    mrp: 1000,
                    price: 900,
                    quantity: 10
                }
            });
        });

        it('should handle product without color', async () => {
            const product = {
                sku: 'SKU002',
                name: 'Test Product',
                brand: 'Test Brand',
                mrp: 1000,
                price: 900,
                quantity: 10
            };

            mockPrismaClient.product.upsert.mockResolvedValue(product);

            await database.insertProduct(product);

            expect(mockPrismaClient.product.upsert).toHaveBeenCalledWith({
                where: { sku: 'SKU002' },
                update: {
                    name: 'Test Product',
                    brand: 'Test Brand',
                    color: undefined,
                    mrp: 1000,
                    price: 900,
                    quantity: 10
                },
                create: {
                    sku: 'SKU002',
                    name: 'Test Product',
                    brand: 'Test Brand',
                    color: undefined,
                    mrp: 1000,
                    price: 900,
                    quantity: 10
                }
            });
        });
    });

    describe('insertProducts', () => {
        it('should insert multiple products in transaction', async () => {
            const products = [
                {
                    sku: 'SKU001',
                    name: 'Product 1',
                    brand: 'Brand 1',
                    color: 'Red',
                    mrp: 1000,
                    price: 900,
                    quantity: 10
                },
                {
                    sku: 'SKU002',
                    name: 'Product 2',
                    brand: 'Brand 2',
                    color: 'Blue',
                    mrp: 2000,
                    price: 1800,
                    quantity: 5
                }
            ];

            mockPrismaClient.$transaction.mockResolvedValue([]);

            await database.insertProducts(products);

            expect(mockPrismaClient.$transaction).toHaveBeenCalled();
            expect(mockPrismaClient.$transaction).toHaveBeenCalledWith(
                expect.arrayContaining([
                    expect.any(Function),
                    expect.any(Function)
                ])
            );
        });
    });

    describe('getProducts', () => {
        it('should return paginated products', async () => {
            const mockProducts = [
                { id: 1, sku: 'SKU001', name: 'Product 1', brand: 'Brand 1', color: 'Red', mrp: 1000, price: 900, quantity: 10 },
                { id: 2, sku: 'SKU002', name: 'Product 2', brand: 'Brand 2', color: 'Blue', mrp: 2000, price: 1800, quantity: 5 }
            ];

            mockPrismaClient.product.findMany.mockResolvedValue(mockProducts);
            mockPrismaClient.product.count.mockResolvedValue(25);

            const result = await database.getProducts(2, 10);

            expect(mockPrismaClient.product.findMany).toHaveBeenCalledWith({
                skip: 10, // (page - 1) * limit = (2 - 1) * 10
                take: 10,
                orderBy: { createdAt: 'desc' }
            });

            expect(mockPrismaClient.product.count).toHaveBeenCalled();

            expect(result).toEqual({
                products: mockProducts,
                total: 25,
                page: 2,
                limit: 10,
                totalPages: 3 // Math.ceil(25 / 10)
            });
        });

        it('should use default pagination values', async () => {
            mockPrismaClient.product.findMany.mockResolvedValue([]);
            mockPrismaClient.product.count.mockResolvedValue(0);

            await database.getProducts();

            expect(mockPrismaClient.product.findMany).toHaveBeenCalledWith({
                skip: 0, // (1 - 1) * 10
                take: 10,
                orderBy: { createdAt: 'desc' }
            });
        });
    });

    describe('searchProducts', () => {
        it('should search products by brand', async () => {
            const mockProducts = [
                { id: 1, sku: 'SKU001', name: 'Product 1', brand: 'Sony', color: 'Black', mrp: 1000, price: 900, quantity: 10 }
            ];

            mockPrismaClient.product.findMany.mockResolvedValue(mockProducts);
            mockPrismaClient.product.count.mockResolvedValue(1);

            const result = await database.searchProducts({ brand: 'Sony' });

            expect(mockPrismaClient.product.findMany).toHaveBeenCalledWith({
                where: {
                    brand: { contains: 'Sony', mode: 'insensitive' }
                },
                skip: 0,
                take: 10,
                orderBy: { createdAt: 'desc' }
            });

            expect(result.filters.brand).toBe('Sony');
        });

        it('should search products by color', async () => {
            mockPrismaClient.product.findMany.mockResolvedValue([]);
            mockPrismaClient.product.count.mockResolvedValue(0);

            await database.searchProducts({ color: 'Red' });

            expect(mockPrismaClient.product.findMany).toHaveBeenCalledWith({
                where: {
                    color: { contains: 'Red', mode: 'insensitive' }
                },
                skip: 0,
                take: 10,
                orderBy: { createdAt: 'desc' }
            });
        });

        it('should search products by price range', async () => {
            mockPrismaClient.product.findMany.mockResolvedValue([]);
            mockPrismaClient.product.count.mockResolvedValue(0);

            await database.searchProducts({ minPrice: 500, maxPrice: 2000 });

            expect(mockPrismaClient.product.findMany).toHaveBeenCalledWith({
                where: {
                    price: {
                        gte: 500,
                        lte: 2000
                    }
                },
                skip: 0,
                take: 10,
                orderBy: { createdAt: 'desc' }
            });
        });

        it('should search products with only minPrice', async () => {
            mockPrismaClient.product.findMany.mockResolvedValue([]);
            mockPrismaClient.product.count.mockResolvedValue(0);

            await database.searchProducts({ minPrice: 1000 });

            expect(mockPrismaClient.product.findMany).toHaveBeenCalledWith({
                where: {
                    price: {
                        gte: 1000
                    }
                },
                skip: 0,
                take: 10,
                orderBy: { createdAt: 'desc' }
            });
        });

        it('should search products with only maxPrice', async () => {
            mockPrismaClient.product.findMany.mockResolvedValue([]);
            mockPrismaClient.product.count.mockResolvedValue(0);

            await database.searchProducts({ maxPrice: 5000 });

            expect(mockPrismaClient.product.findMany).toHaveBeenCalledWith({
                where: {
                    price: {
                        lte: 5000
                    }
                },
                skip: 0,
                take: 10,
                orderBy: { createdAt: 'desc' }
            });
        });

        it('should search products with multiple filters', async () => {
            mockPrismaClient.product.findMany.mockResolvedValue([]);
            mockPrismaClient.product.count.mockResolvedValue(0);

            await database.searchProducts({ 
                brand: 'Sony', 
                color: 'Black', 
                minPrice: 1000, 
                maxPrice: 5000,
                page: 2,
                limit: 5
            });

            expect(mockPrismaClient.product.findMany).toHaveBeenCalledWith({
                where: {
                    brand: { contains: 'Sony', mode: 'insensitive' },
                    color: { contains: 'Black', mode: 'insensitive' },
                    price: {
                        gte: 1000,
                        lte: 5000
                    }
                },
                skip: 5, // (2 - 1) * 5
                take: 5,
                orderBy: { createdAt: 'desc' }
            });
        });

        it('should handle no filters', async () => {
            mockPrismaClient.product.findMany.mockResolvedValue([]);
            mockPrismaClient.product.count.mockResolvedValue(0);

            await database.searchProducts({});

            expect(mockPrismaClient.product.findMany).toHaveBeenCalledWith({
                where: {},
                skip: 0,
                take: 10,
                orderBy: { createdAt: 'desc' }
            });
        });
    });

    describe('close', () => {
        it('should disconnect from database', async () => {
            mockPrismaClient.$disconnect.mockResolvedValue(undefined);

            await database.close();

            expect(mockPrismaClient.$disconnect).toHaveBeenCalled();
        });
    });
});
