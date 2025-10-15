
import type { ProductRow } from '../database.ts';

export const REQUIRED_FIELDS = ['sku', 'name', 'brand', 'mrp', 'price'];

export interface ValidationResult {
    isValid: boolean;
    errors: string[];
}

export interface CSVValidationResult {
    validRows: ProductRow[];
    invalidRows: { row: any; errors: string[] }[];
    totalRows: number;
}

export function validateProductRow(row: any, rowIndex: number): ValidationResult {
    const errors: string[] = [];
    
    // Check required fields
    for (const field of REQUIRED_FIELDS) {
        if (!row[field] || (typeof row[field] === 'string' && row[field].trim() === '')) {
            errors.push(`Row ${rowIndex + 1}: Missing required field '${field}'`);
        }
    }
    
    // Validate numeric fields
    const mrp = parseFloat(row.mrp);
    const price = parseFloat(row.price);
    const quantity = row.quantity ? parseFloat(row.quantity) : 0;
    
    if (isNaN(mrp)) {
        errors.push(`Row ${rowIndex + 1}: Invalid MRP value '${row.mrp}'`);
    }
    
    if (isNaN(price)) {
        errors.push(`Row ${rowIndex + 1}: Invalid price value '${row.price}'`);
    }
    
    if (row.quantity && isNaN(quantity)) {
        errors.push(`Row ${rowIndex + 1}: Invalid quantity value '${row.quantity}'`);
    }
    
    // Business rules validation
    if (!isNaN(mrp) && !isNaN(price) && price > mrp) {
        errors.push(`Row ${rowIndex + 1}: Price (${price}) cannot be greater than MRP (${mrp})`);
    }
    
    if (!isNaN(quantity) && quantity < 0) {
        errors.push(`Row ${rowIndex + 1}: Quantity (${quantity}) must be greater than or equal to 0`);
    }
    
    return {
        isValid: errors.length === 0,
        errors
    };
}

export function validateCSVData(parsedData: any[]): CSVValidationResult {
    const validRows: ProductRow[] = [];
    const invalidRows: { row: any; errors: string[] }[] = [];
    
    parsedData.forEach((row, index) => {
        const validation = validateProductRow(row, index);
        
        if (validation.isValid) {
            validRows.push({
                sku: row.sku.trim(),
                name: row.name.trim(),
                brand: row.brand.trim(),
                color: row.color ? row.color.trim() : undefined,
                mrp: parseFloat(row.mrp),
                price: parseFloat(row.price),
                quantity: row.quantity ? parseInt(row.quantity) : 0
            });
        } else {
            invalidRows.push({
                row,
                errors: validation.errors
            });
        }
    });
    
    return {
        validRows,
        invalidRows,
        totalRows: parsedData.length
    };
}