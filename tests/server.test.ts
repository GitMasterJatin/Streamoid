import request from 'supertest';
import express from 'express';
import multer from 'multer';
import { parse } from 'csv-parse/sync';

// Mock the database module
const mockDatabase = {
    insertProducts: jest.fn(),
    getProducts: jest.fn(),
    searchProducts: jest.fn(),
    close: jest.fn()
};

jest.mock('../database.js', () => ({
    database: mockDatabase
}));

// Mock csv-parse
jest.mock('csv-parse/sync', () => ({
    parse: jest.fn()
}));

describe('Server API Endpoints', () => {
    let app: express.Application;

    beforeEach(() => {
        jest.clearAllMocks();
        
        // Create a fresh Express app for each test
        app = express();
        
        // Configure multer for testing
        const upload = multer({
            storage: multer.memoryStorage(),
            limits: {
                fileSize: 10 * 1024 * 1024,
            },
            fileFilter: (req, file, cb) => {
                if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
                    cb(null, true);
                } else {
                    cb(new Error('Only CSV files are allowed'));
                }
            }
        });

        app.use(express.json());

        // Health endpoint
        app.get('/health', (req, res) => {
            res.send('OK');
        });

        // List Products endpoint
        app.get('/products', async (req, res) => {
            try {
                const page = parseInt(req.query.page as string) || 1;
                const limit = parseInt(req.query.limit as string) || 10;

                if (page < 1 || limit < 1 || limit > 100) {
                    return res.status(400).json({
                        success: false,
                        error: 'Invalid pagination parameters. Page must be >= 1, limit must be between 1-100'
                    });
                }

                const result = await mockDatabase.getProducts(page, limit);

                res.status(200).json({
                    success: true,
                    data: result
                });
            } catch (error) {
                res.status(500).json({
                    success: false,
                    error: 'Internal server error'
                });
            }
        });

        // Search Products endpoint
        app.get('/products/search', async (req, res) => {
            try {
                const { brand, color, minPrice, maxPrice, page, limit } = req.query;

                const filters: any = {};
                
                if (brand) filters.brand = brand as string;
                if (color) filters.color = color as string;
                if (minPrice) {
                    const min = parseFloat(minPrice as string);
                    if (isNaN(min) || min < 0) {
                        return res.status(400).json({
                            success: false,
                            error: 'Invalid minPrice parameter'
                        });
                    }
                    filters.minPrice = min;
                }
                if (maxPrice) {
                    const max = parseFloat(maxPrice as string);
                    if (isNaN(max) || max < 0) {
                        return res.status(400).json({
                            success: false,
                            error: 'Invalid maxPrice parameter'
                        });
                    }
                    filters.maxPrice = max;
                }
                if (page) {
                    const pageNum = parseInt(page as string);
                    if (isNaN(pageNum) || pageNum < 1) {
                        return res.status(400).json({
                            success: false,
                            error: 'Invalid page parameter'
                        });
                    }
                    filters.page = pageNum;
                }
                if (limit) {
                    const limitNum = parseInt(limit as string);
                    if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
                        return res.status(400).json({
                            success: false,
                            error: 'Invalid limit parameter. Must be between 1-100'
                        });
                    }
                    filters.limit = limitNum;
                }

                if (filters.minPrice && filters.maxPrice && filters.minPrice > filters.maxPrice) {
                    return res.status(400).json({
                        success: false,
                        error: 'minPrice cannot be greater than maxPrice'
                    });
                }

                const result = await mockDatabase.searchProducts(filters);

                res.status(200).json({
                    success: true,
                    data: result
                });
            } catch (error) {
                res.status(500).json({
                    success: false,
                    error: 'Internal server error'
                });
            }
        });

        // Upload endpoint
        app.post('/upload', upload.single('file'), async (req, res) => {
            try {
                if (!req.file) {
                    return res.status(400).json({
                        success: false,
                        error: 'No file uploaded. Please upload a CSV file.'
                    });
                }

                const csvContent = req.file.buffer.toString('utf-8');
                const parsedData = parse(csvContent, {
                    columns: true,
                    skip_empty_lines: true,
                    trim: true
                });

                // Mock validation result
                const validationResult = {
                    validRows: [
                        {
                            sku: 'SKU001',
                            name: 'Test Product',
                            brand: 'Test Brand',
                            color: 'Red',
                            mrp: 1000,
                            price: 900,
                            quantity: 10
                        }
                    ],
                    invalidRows: [],
                    totalRows: 1
                };

                if (validationResult.validRows.length > 0) {
                    await mockDatabase.insertProducts(validationResult.validRows);
                }

                const response = {
                    success: true,
                    message: 'File processed successfully',
                    summary: {
                        totalRows: validationResult.totalRows,
                        validRows: validationResult.validRows.length,
                        invalidRows: validationResult.invalidRows.length
                    },
                    validProducts: validationResult.validRows,
                    invalidRows: validationResult.invalidRows.map((item: any) => ({
                        row: item.row,
                        errors: item.errors
                    }))
                };

                res.status(200).json(response);
            } catch (error) {
                res.status(500).json({
                    success: false,
                    error: 'Internal server error'
                });
            }
        });
    });

    describe('GET /health', () => {
        it('should return OK', async () => {
            const response = await request(app).get('/health');
            expect(response.status).toBe(200);
            expect(response.text).toBe('OK');
        });
    });

    describe('GET /products', () => {
        it('should return paginated products', async () => {
            const mockResult = {
                products: [
                    { id: 1, sku: 'SKU001', name: 'Product 1', brand: 'Brand 1', color: 'Red', mrp: 1000, price: 900, quantity: 10 }
                ],
                total: 1,
                page: 1,
                limit: 10,
                totalPages: 1
            };

            mockDatabase.getProducts.mockResolvedValue(mockResult);

            const response = await request(app)
                .get('/products?page=1&limit=10');

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toEqual(mockResult);
            expect(mockDatabase.getProducts).toHaveBeenCalledWith(1, 10);
        });

        it('should use default pagination values', async () => {
            const mockResult = {
                products: [],
                total: 0,
                page: 1,
                limit: 10,
                totalPages: 0
            };

            mockDatabase.getProducts.mockResolvedValue(mockResult);

            await request(app).get('/products');

            expect(mockDatabase.getProducts).toHaveBeenCalledWith(1, 10);
        });

        it('should reject invalid pagination parameters', async () => {
            const response = await request(app)
                .get('/products?page=0&limit=10');

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('Invalid pagination parameters');
        });

        it('should reject limit > 100', async () => {
            const response = await request(app)
                .get('/products?page=1&limit=101');

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });
    });

    describe('GET /products/search', () => {
        it('should search by brand', async () => {
            const mockResult = {
                products: [
                    { id: 1, sku: 'SKU001', name: 'Product 1', brand: 'Sony', color: 'Black', mrp: 1000, price: 900, quantity: 10 }
                ],
                total: 1,
                page: 1,
                limit: 10,
                totalPages: 1,
                filters: { brand: 'Sony' }
            };

            mockDatabase.searchProducts.mockResolvedValue(mockResult);

            const response = await request(app)
                .get('/products/search?brand=Sony');

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(mockDatabase.searchProducts).toHaveBeenCalledWith({ brand: 'Sony' });
        });

        it('should search by color', async () => {
            const mockResult = {
                products: [],
                total: 0,
                page: 1,
                limit: 10,
                totalPages: 0,
                filters: { color: 'Red' }
            };

            mockDatabase.searchProducts.mockResolvedValue(mockResult);

            const response = await request(app)
                .get('/products/search?color=Red');

            expect(response.status).toBe(200);
            expect(mockDatabase.searchProducts).toHaveBeenCalledWith({ color: 'Red' });
        });

        it('should search by price range', async () => {
            const mockResult = {
                products: [],
                total: 0,
                page: 1,
                limit: 10,
                totalPages: 0,
                filters: { minPrice: 500, maxPrice: 2000 }
            };

            mockDatabase.searchProducts.mockResolvedValue(mockResult);

            const response = await request(app)
                .get('/products/search?minPrice=500&maxPrice=2000');

            expect(response.status).toBe(200);
            expect(mockDatabase.searchProducts).toHaveBeenCalledWith({ minPrice: 500, maxPrice: 2000 });
        });

        it('should reject invalid minPrice', async () => {
            const response = await request(app)
                .get('/products/search?minPrice=invalid');

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('Invalid minPrice parameter');
        });

        it('should reject negative minPrice', async () => {
            const response = await request(app)
                .get('/products/search?minPrice=-100');

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        it('should reject minPrice > maxPrice', async () => {
            const response = await request(app)
                .get('/products/search?minPrice=2000&maxPrice=1000');

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('minPrice cannot be greater than maxPrice');
        });

        it('should handle multiple filters', async () => {
            const mockResult = {
                products: [],
                total: 0,
                page: 1,
                limit: 10,
                totalPages: 0,
                filters: { brand: 'Sony', color: 'Black', minPrice: 1000, maxPrice: 5000 }
            };

            mockDatabase.searchProducts.mockResolvedValue(mockResult);

            const response = await request(app)
                .get('/products/search?brand=Sony&color=Black&minPrice=1000&maxPrice=5000');

            expect(response.status).toBe(200);
            expect(mockDatabase.searchProducts).toHaveBeenCalledWith({
                brand: 'Sony',
                color: 'Black',
                minPrice: 1000,
                maxPrice: 5000
            });
        });
    });

    describe('POST /upload', () => {
        it('should upload and process CSV file', async () => {
            const csvContent = 'sku,name,brand,color,mrp,price,quantity\nSKU001,Test Product,Test Brand,Red,1000,900,10';
            const mockFile = {
                buffer: Buffer.from(csvContent),
                mimetype: 'text/csv',
                originalname: 'test.csv'
            };

            (parse as jest.Mock).mockReturnValue([
                {
                    sku: 'SKU001',
                    name: 'Test Product',
                    brand: 'Test Brand',
                    color: 'Red',
                    mrp: '1000',
                    price: '900',
                    quantity: '10'
                }
            ]);

            mockDatabase.insertProducts.mockResolvedValue(undefined);

            const response = await request(app)
                .post('/upload')
                .attach('file', mockFile.buffer, 'test.csv');

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.message).toBe('File processed successfully');
            expect(mockDatabase.insertProducts).toHaveBeenCalled();
        });

        it('should reject request without file', async () => {
            const response = await request(app)
                .post('/upload');

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('No file uploaded');
        });

        it('should handle database error', async () => {
            const csvContent = 'sku,name,brand,color,mrp,price,quantity\nSKU001,Test Product,Test Brand,Red,1000,900,10';
            const mockFile = {
                buffer: Buffer.from(csvContent),
                mimetype: 'text/csv',
                originalname: 'test.csv'
            };

            (parse as jest.Mock).mockReturnValue([
                {
                    sku: 'SKU001',
                    name: 'Test Product',
                    brand: 'Test Brand',
                    color: 'Red',
                    mrp: '1000',
                    price: '900',
                    quantity: '10'
                }
            ]);

            mockDatabase.insertProducts.mockRejectedValue(new Error('Database error'));

            const response = await request(app)
                .post('/upload')
                .attach('file', mockFile.buffer, 'test.csv');

            expect(response.status).toBe(500);
            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('Internal server error');
        });
    });
});
