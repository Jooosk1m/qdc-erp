"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Package, Plus, Search } from "lucide-react";

type Product = {
  id: number;
  name: string;
  price: string; // Decimal arrives as a string in JSON
  stock: number;
};

type FieldName = "name" | "price" | "stock";
type FieldErrors = Partial<Record<FieldName, string>>;

// At or below this count a product is flagged "Low". Adjust per store.
const LOW_STOCK = 10;

const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });

// Light surfaces: focus rings are pine (marigold is too pale on white).
const ring = "outline-offset-2 focus-visible:outline-2 focus-visible:outline-pine";
const inputBase = `h-11 w-full rounded-md border bg-surface px-3 text-sm placeholder:text-muted ${ring}`;
const buttonSecondary = `inline-flex h-11 items-center justify-center rounded-md border border-line px-4 text-sm font-medium text-ink transition-colors hover:bg-field active:bg-line/60 ${ring}`;

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

function StockCell({ stock }: { stock: number }) {
  return (
    <span className="inline-flex items-center justify-end gap-2">
      {stock === 0 ? (
        <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-700">
          Out of stock
        </span>
      ) : stock <= LOW_STOCK ? (
        <span className="rounded bg-marigold/20 px-1.5 py-0.5 text-xs font-medium text-ink">
          Low
        </span>
      ) : null}
      <span className="tabular-nums">{stock}</span>
    </span>
  );
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [query, setQuery] = useState("");

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/products");
      if (!res.ok) throw new Error("Failed to load");
      setProducts(await res.json());
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? products.filter((p) => p.name.toLowerCase().includes(q)) : products;
  }, [products, query]);

  const needRestock = products.filter((p) => p.stock <= LOW_STOCK).length;

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (!name.trim()) next.name = "Enter a product name.";
    const p = Number(price);
    if (price.trim() === "" || !Number.isFinite(p) || p < 0)
      next.price = "Enter a price of 0 or more.";
    const s = Number(stock);
    if (stock.trim() === "" || !Number.isInteger(s) || s < 0)
      next.stock = "Enter a whole number, 0 or more.";
    return next;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const found = validate();
    setErrors(found);
    const first = (["name", "price", "stock"] as const).find((f) => found[f]);
    if (first) {
      document.getElementById(`product-${first}`)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          price: Number(price),
          stock: Number(stock),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Couldn’t add the product. Try again.");
      }
      setName("");
      setPrice("");
      setStock("");
      await load();
      document.getElementById("product-name")?.focus();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Couldn’t add the product. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    // The page title lives in the Topbar's h1, so this page starts at h2.
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section
        aria-labelledby="products-title"
        className="rounded-md border border-line bg-surface"
      >
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="min-w-0 flex-1">
            <h2 id="products-title" className="text-base font-semibold text-ink">
              All products
            </h2>
            {status === "ready" && (
              <p className="text-sm text-muted">
                {products.length} {products.length === 1 ? "product" : "products"}
                {needRestock > 0 && ` · ${needRestock} to restock`}
              </p>
            )}
          </div>
          {status === "ready" && products.length > 0 && (
            <label className="relative block w-full sm:w-64">
              <span className="sr-only">Filter products</span>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by name"
                className={`${inputBase} border-line bg-field pl-10 focus-visible:bg-surface`}
              />
            </label>
          )}
        </div>

        {status === "loading" && (
          <div aria-busy="true" className="divide-y divide-line">
            <span className="sr-only" role="status">
              Loading products
            </span>
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-4">
                <div className="h-4 flex-1 animate-pulse rounded bg-field motion-reduce:animate-none" />
                <div className="h-4 w-20 animate-pulse rounded bg-field motion-reduce:animate-none" />
                <div className="h-4 w-12 animate-pulse rounded bg-field motion-reduce:animate-none" />
              </div>
            ))}
          </div>
        )}

        {status === "error" && (
          <div role="alert" className="flex flex-col items-start gap-3 p-6">
            <p className="text-sm text-red-700">Couldn’t load products.</p>
            <button
              type="button"
              onClick={() => {
                setStatus("loading");
                load();
              }}
              className={buttonSecondary}
            >
              Try again
            </button>
          </div>
        )}

        {status === "ready" && products.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <Package className="size-8 text-muted" aria-hidden />
            <p className="text-sm font-medium text-ink">No products yet</p>
            <p className="text-sm text-muted">Add the first one with the form.</p>
          </div>
        )}

        {status === "ready" && products.length > 0 && visible.length === 0 && (
          <p className="px-6 py-14 text-center text-sm text-muted">
            No products match “{query.trim()}”.
          </p>
        )}

        {status === "ready" && visible.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-line">
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Product
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  Price
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  Stock
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3.5 font-medium text-ink">{p.name}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {peso.format(Number(p.price))}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <StockCell stock={p.stock} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section
        aria-labelledby="add-title"
        className="rounded-md border border-line bg-surface p-4 lg:sticky lg:top-20"
      >
        <h2 id="add-title" className="text-base font-semibold text-ink">
          Add product
        </h2>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <Field id="product-name" label="Name" error={errors.name}>
            <input
              id="product-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "product-name-error" : undefined}
              autoComplete="off"
              className={`${inputBase} ${errors.name ? "border-red-600" : "border-line"}`}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field id="product-price" label="Price" error={errors.price}>
              <div className="relative">
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted"
                >
                  ₱
                </span>
                <input
                  id="product-price"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  aria-invalid={!!errors.price}
                  aria-describedby={errors.price ? "product-price-error" : undefined}
                  placeholder="0.00"
                  className={`${inputBase} pl-7 ${errors.price ? "border-red-600" : "border-line"}`}
                />
              </div>
            </Field>
            <Field id="product-stock" label="Stock" error={errors.stock}>
              <input
                id="product-stock"
                inputMode="numeric"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                aria-invalid={!!errors.stock}
                aria-describedby={errors.stock ? "product-stock-error" : undefined}
                placeholder="0"
                className={`${inputBase} ${errors.stock ? "border-red-600" : "border-line"}`}
              />
            </Field>
          </div>

          {formError && (
            <p role="alert" className="text-sm text-red-700">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-pine px-4 text-sm font-medium text-white transition-colors hover:bg-pine-hi active:bg-pine-hi/80 disabled:opacity-60 ${ring}`}
          >
            <Plus className="size-4" aria-hidden />
            {submitting ? "Adding…" : "Add product"}
          </button>
        </form>
      </section>
    </div>
  );
}