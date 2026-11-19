"use client";

import { useEffect, useState } from "react";

type Product = {
  id: number;
  name: string;
  price: string; // Decimal arrives as a string in JSON
  stock: number;
};

export default function ProductsPage() {
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    async function loadProducts() {
        try {
        const res = await fetch("/api/products");
        if (!res.ok) throw new Error("Failed to load");
        setProducts(await res.json());
        } catch {
        setError("Couldn't load products");
        } finally {
        setLoading(false);
        }
    }

    useEffect(() => {
        loadProducts();
    }, []);

    const [name, setName] = useState("");
    const [price, setPrice] = useState("");
    const [stock, setStock] = useState("");
    const [formError, setFormError] = useState<string | null>(null);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setFormError(null);
        
        try {
            const res = await fetch("/api/products", {
                method: "POST",
                body: JSON.stringify({
                    name,
                    price: parseFloat(price),
                    stock: parseInt(stock, 10),
                }),
                headers: { "Content-Type": "application/json" },
            });

            if (!res.ok) {
                setFormError("Failed to create product");
                const data = await res.json();
                throw new Error(data.error || "Failed to create product");
            }

            setName("");
            setPrice("");
            setStock("");
            loadProducts();
        } catch (err: any) {
            setFormError(err.message);
        }

    }

    if (loading) return <p className="p-6">Loading...</p>;
    if (error) return <p className="p-6 text-red-600">{error}</p>;

    return (
        <main className="mx-auto max-w-xl p-6">
        <h1 className="mb-4 text-2xl font-bold">Products</h1>

        <ul className="divide-y rounded border">
            {products.map((p) => (
            <li key={p.id} className="flex justify-between p-3">
                <span>{p.name}</span>
                <span>
                ₱{Number(p.price).toFixed(2)} · stock {p.stock}
                </span>
            </li>
            ))}
        </ul>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3">

        <input
            className="w-full rounded border p-2"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
        />
        <input
            className="w-full rounded border p-2"
            placeholder="Price"
            type="number"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
        />
        <input
            className="w-full rounded border p-2"
            placeholder="Stock"
            type="number"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
        />

        {formError && <p className="text-red-600">{formError}</p>}
        <button className="rounded bg-black px-4 py-2 text-white">Add product</button>
        </form>
        </main>
    );
}