import { validateProductRow, validateCSVData } from '../utils/index.js';

describe('CSV Validation Utils', () => {
    describe('validateProductRow', () => {
        it('should validate a correct product row', () => {
            const validRow = {
                sku: 'SKU001',
                name: 'Test Product',
                brand: 'Test Brand',
                color: 'Red',
                mrp: 1000,
                price: 900,
                quantity: 10
            };

            const result = validateProductRow(validRow, 0);
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        it('should reject row with missing required fields', () => {
            const invalidRow = {
                sku: 'SKU001',
                name: 'Test Product',
                // missing brand, mrp, price
                color: 'Red',
                quantity: 10
            };

            const result = validateProductRow(invalidRow, 0);
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Row 1: Missing required field \'brand\'');
            expect(result.errors).toContain('Row 1: Missing required field \'mrp\'');
            expect(result.errors).toContain('Row 1: Missing required field \'price\'');
        });

        it('should reject row with empty required fields', () => {
            const invalidRow = {
                sku: '',
                name: 'Test Product',
                brand: 'Test Brand',
                mrp: 1000,
                price: 900,
                quantity: 10
            };

            const result = validateProductRow(invalidRow, 0);
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Row 1: Missing required field \'sku\'');
        });

        it('should reject row where price > mrp', () => {
            const invalidRow = {
                sku: 'SKU001',
                name: 'Test Product',
                brand: 'Test Brand',
                color: 'Red',
                mrp: 1000,
                price: 1200, // price > mrp
                quantity: 10
            };

            const result = validateProductRow(invalidRow, 0);
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Row 1: Price (1200) cannot be greater than MRP (1000)');
        });

        it('should reject row with negative quantity', () => {
            const invalidRow = {
                sku: 'SKU001',
                name: 'Test Product',
                brand: 'Test Brand',
                color: 'Red',
                mrp: 1000,
                price: 900,
                quantity: -5 // negative quantity
            };

            const result = validateProductRow(invalidRow, 0);
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Row 1: Quantity (-5) must be greater than or equal to 0');
        });

        it('should reject row with invalid numeric values', () => {
            const invalidRow = {
                sku: 'SKU001',
                name: 'Test Product',
                brand: 'Test Brand',
                color: 'Red',
                mrp: 'invalid', // invalid number
                price: 900,
                quantity: 10
            };

            const result = validateProductRow(invalidRow, 0);
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Row 1: Invalid MRP value \'invalid\'');
        });

        it('should accept row with zero quantity', () => {
            const validRow = {
                sku: 'SKU001',
                name: 'Test Product',
                brand: 'Test Brand',
                color: 'Red',
                mrp: 1000,
                price: 900,
                quantity: 0
            };

            const result = validateProductRow(validRow, 0);
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        it('should accept row without color field', () => {
            const validRow = {
                sku: 'SKU001',
                name: 'Test Product',
                brand: 'Test Brand',
                mrp: 1000,
                price: 900,
                quantity: 10
            };

            const result = validateProductRow(validRow, 0);
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });
    });

    describe('validateCSVData', () => {
        it('should validate mixed valid and invalid rows', () => {
            const csvData = [
                {
                    sku: 'SKU001',
                    name: 'Valid Product',
                    brand: 'Test Brand',
                    color: 'Red',
                    mrp: 1000,
                    price: 900,
                    quantity: 10
                },
                {
                    sku: 'SKU002',
                    name: 'Invalid Product',
                    brand: 'Test Brand',
                    color: 'Blue',
                    mrp: 1000,
                    price: 1200, // invalid: price > mrp
                    quantity: 5
                },
                {
                    sku: 'SKU003',
                    name: 'Another Valid Product',
                    brand: 'Another Brand',
                    mrp: 500,
                    price: 450,
                    quantity: 20
                }
            ];

            const result = validateCSVData(csvData);

            expect(result.totalRows).toBe(3);
            expect(result.validRows).toHaveLength(2);
            expect(result.invalidRows).toHaveLength(1);
            expect(result.validRows[0].sku).toBe('SKU001');
            expect(result.validRows[1].sku).toBe('SKU003');
            expect(result.invalidRows[0].row.sku).toBe('SKU002');
            expect(result.invalidRows[0].errors[0]).toContain('Price (1200) cannot be greater than MRP (1000)');
        });

        it('should handle empty CSV data', () => {
            const result = validateCSVData([]);
            
            expect(result.totalRows).toBe(0);
            expect(result.validRows).toHaveLength(0);
            expect(result.invalidRows).toHaveLength(0);
        });

        it('should trim string values in valid rows', () => {
            const csvData = [
                {
                    sku: '  SKU001  ',
                    name: '  Test Product  ',
                    brand: '  Test Brand  ',
                    color: '  Red  ',
                    mrp: 1000,
                    price: 900,
                    quantity: 10
                }
            ];

            const result = validateCSVData(csvData);

            expect(result.validRows).toHaveLength(1);
            expect(result.validRows[0].sku).toBe('SKU001');
            expect(result.validRows[0].name).toBe('Test Product');
            expect(result.validRows[0].brand).toBe('Test Brand');
            expect(result.validRows[0].color).toBe('Red');
        });

        it('should convert string numbers to appropriate types', () => {
            const csvData = [
                {
                    sku: 'SKU001',
                    name: 'Test Product',
                    brand: 'Test Brand',
                    color: 'Red',
                    mrp: '1000.50', // string number
                    price: '900.25', // string number
                    quantity: '10' // string number
                }
            ];

            const result = validateCSVData(csvData);

            expect(result.validRows).toHaveLength(1);
            expect(result.validRows[0].mrp).toBe(1000.50);
            expect(result.validRows[0].price).toBe(900.25);
            expect(result.validRows[0].quantity).toBe(10);
        });
    });
});
