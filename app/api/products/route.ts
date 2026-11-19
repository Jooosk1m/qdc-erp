import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const products = await prisma.product.findMany({
            orderBy: { id: "asc" },
        });
        return NextResponse.json(products);
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();

        if (
            typeof body.name !== "string" ||
            body.name.trim().length < 2 ||
            body.name.trim().length > 100 ||
            !/[a-zA-Z]/.test(body.name.trim())
        ) {
            return NextResponse.json(
                { error: "Invalid product name" },
                { status: 400 }
            );
        }


        if (
            typeof body.price !== "number" ||
            !Number.isFinite(body.price) ||
            body.price <= 0
        ) {
            return NextResponse.json(
                { error: "Invalid product price" },
                { status: 400 }
            );
        }

        if (
            typeof body.stock !== "number" ||
            !Number.isInteger(body.stock) ||
            body.stock < 0
        ) {
            return NextResponse.json(
                { error: "Invalid product stock" },
                { status: 400 }
            );
        }

        const Product = await prisma.product.create({
            data: {
                name: body.name.trim(),
                price: body.price,
                stock: Number.isInteger(body.stock) ? body.stock : 0
            }
        });
        return NextResponse.json(Product, { status: 201 });

    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
    }
}