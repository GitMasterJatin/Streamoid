import express from "express";
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import { validateCSVData } from './utils/index.ts';
import { database } from './database.ts';

const app = express();

// Configure multer for file uploads
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
    },
    fileFilter: (_req, file, cb) => {
        if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
            cb(null, true);
        } else {
            cb(new Error('Only CSV files are allowed'));
        }
    }
});

// Middleware
app.use(express.json());

app.get("/health", (_req, res) => {
    res.send("OK");
});

// List Products with pagination
app.get("/products", async (req, res) => {
    try {
        const page = parseInt(req.query['page'] as string) || 1;
        const limit = parseInt(req.query['limit'] as string) || 10;

        // Validate pagination parameters
        if (page < 1 || limit < 1 || limit > 100) {
            return res.status(400).json({
                success: false,
                error: "Invalid pagination parameters. Page must be >= 1, limit must be between 1-100"
            });
        }

        const result = await database.getProducts(page, limit);

        return res.status(200).json({
            success: true,
            data: result
        });

    } catch (error) {
        console.error('List products error:', error);
        return res.status(500).json({
            success: false,
            error: "Internal server error"
        });
    }
});

// Search Products with filters
app.get("/products/search", async (req, res) => {
    try {
        const {
            brand,
            color,
            minPrice,
            maxPrice,
            page,
            limit
        } = req.query;

        // Parse and validate parameters
        const filters: any = {};
        
        if (brand) filters.brand = brand as string;
        if (color) filters.color = color as string;
        if (minPrice) {
            const min = parseFloat(minPrice as string);
            if (isNaN(min) || min < 0) {
                return res.status(400).json({
                    success: false,
                    error: "Invalid minPrice parameter"
                });
            }
            filters.minPrice = min;
        }
        if (maxPrice) {
            const max = parseFloat(maxPrice as string);
            if (isNaN(max) || max < 0) {
                return res.status(400).json({
                    success: false,
                    error: "Invalid maxPrice parameter"
                });
            }
            filters.maxPrice = max;
        }
        if (page) {
            const pageNum = parseInt(page as string);
            if (isNaN(pageNum) || pageNum < 1) {
                return res.status(400).json({
                    success: false,
                    error: "Invalid page parameter"
                });
            }
            filters.page = pageNum;
        }
        if (limit) {
            const limitNum = parseInt(limit as string);
            if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
                return res.status(400).json({
                    success: false,
                    error: "Invalid limit parameter. Must be between 1-100"
                });
            }
            filters.limit = limitNum;
        }

        // Validate price range
        if (filters.minPrice && filters.maxPrice && filters.minPrice > filters.maxPrice) {
            return res.status(400).json({
                success: false,
                error: "minPrice cannot be greater than maxPrice"
            });
        }

        const result = await database.searchProducts(filters);

        return res.status(200).json({
            success: true,
            data: result
        });

    } catch (error) {
        console.error('Search products error:', error);
        return res.status(500).json({
            success: false,
            error: "Internal server error"
        });
    }
});

app.post("/upload", upload.single('file'), async (req, res) => {
    try {
        // Check if file was uploaded
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: "No file uploaded. Please upload a CSV file."
            });
        }

        // Parse CSV data
        let parsedData;
        try {
            const csvContent = req.file.buffer.toString('utf-8');
            parsedData = parse(csvContent, {
                columns: true,
                skip_empty_lines: true,
                trim: true
            });
        } catch (parseError) {
            return res.status(400).json({
                success: false,
                error: "Invalid CSV format. Please check your file."
            });
        }

        // Validate the data
        const validationResult = validateCSVData(parsedData);

        // Store valid rows in database
        if (validationResult.validRows.length > 0) {
            try {
                await database.insertProducts(validationResult.validRows);
            } catch (dbError) {
                console.error('Database error:', dbError);
                return res.status(500).json({
                    success: false,
                    error: "Failed to save products to database"
                });
            }
        }

        // Prepare response
        const response = {
            success: true,
            message: "File processed successfully",
            summary: {
                totalRows: validationResult.totalRows,
                validRows: validationResult.validRows.length,
                invalidRows: validationResult.invalidRows.length
            },
            validProducts: validationResult.validRows,
            invalidRows: validationResult.invalidRows.map(item => ({
                row: item.row,
                errors: item.errors
            }))
        };

        return res.status(200).json(response);

    } catch (error) {
        console.error('Upload error:', error);
        return res.status(500).json({
            success: false,
            error: "Internal server error"
        });
    }
});

// Error handling middleware
app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                error: "File too large. Maximum size is 10MB."
            });
        }
    }
    
    if (error.message === 'Only CSV files are allowed') {
        return res.status(400).json({
            success: false,
            error: error.message
        });
    }

    return res.status(500).json({
        success: false,
        error: "Internal server error"
    });
});

//shutting the db 
process.on('SIGINT', async () => {
    console.log('Shutting down gracefully...');
    await database.close();
    process.exit(0);
});

app.listen(3000, () => {
    console.log("Server is running on port 3000");
});