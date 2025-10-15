import { PrismaClient } from './generated/prisma/index.js';

interface ProductRow {
    sku: string;
    name: string;
    brand: string;
    color?: string;
    mrp: number;
    price: number;
    quantity?: number;
}

class Database {
    private prisma: PrismaClient;

    constructor() {
        this.prisma = new PrismaClient();
    }

    async insertProduct(product: ProductRow): Promise<void> {
        await this.prisma.product.upsert({
            where: { sku: product.sku },
            update: {
                name: product.name,
                brand: product.brand,
                // color: product.color, // Will be available after Prisma client generation
                mrp: product.mrp,
                price: product.price,
                quantity: product.quantity || 0,
            },
            create: {
                sku: product.sku,
                name: product.name,
                brand: product.brand,
                // color: product.color, // Will be available after Prisma client generation
                mrp: product.mrp,
                price: product.price,
                quantity: product.quantity || 0,
            },
        });
    }

    async insertProducts(products: ProductRow[]): Promise<void> {
        // Use transaction to ensure all products are inserted or none
        await this.prisma.$transaction(
            products.map(product =>
                this.prisma.product.upsert({
                    where: { sku: product.sku },
                    update: {
                        name: product.name,
                        brand: product.brand,
                        // color: product.color, // Will be available after Prisma client generation
                        mrp: product.mrp,
                        price: product.price,
                        quantity: product.quantity || 0,
                    },
                    create: {
                        sku: product.sku,
                        name: product.name,
                        brand: product.brand,
                        // color: product.color, // Will be available after Prisma client generation
                        mrp: product.mrp,
                        price: product.price,
                        quantity: product.quantity || 0,
                    },
                })
            )
        );
    }

    async getProducts(page: number = 1, limit: number = 10): Promise<{
        products: any[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }> {
        const skip = (page - 1) * limit;
        
        const [products, total] = await Promise.all([
            this.prisma.product.findMany({
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' }
            }),
            this.prisma.product.count()
        ]);

        return {
            products,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
        };
    }

    async searchProducts(filters: {
        brand?: string;
        color?: string;
        minPrice?: number;
        maxPrice?: number;
        page?: number;
        limit?: number;
    }): Promise<{
        products: any[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
        filters: any;
    }> {
        const { brand, color, minPrice, maxPrice, page = 1, limit = 10 } = filters;
        const skip = (page - 1) * limit;

        // Build where clause
        const where: any = {};

        if (brand) {
            where.brand = { contains: brand, mode: 'insensitive' };
        }

        if (color) {
            where.color = { contains: color, mode: 'insensitive' };
        }

        if (minPrice !== undefined || maxPrice !== undefined) {
            where.price = {};
            if (minPrice !== undefined) where.price.gte = minPrice;
            if (maxPrice !== undefined) where.price.lte = maxPrice;
        }

        const [products, total] = await Promise.all([
            this.prisma.product.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' }
            }),
            this.prisma.product.count({ where })
        ]);

        return {
            products,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            filters: { brand, color, minPrice, maxPrice }
        };
    }

    async close(): Promise<void> {
        await this.prisma.$disconnect();
    }
}

export const database = new Database();
export type { ProductRow };
