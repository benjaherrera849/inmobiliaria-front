// src/lib/api.ts

export type TipoPropiedad = "CASA" | "DEPARTAMENTO" | "LOTE" | "OTROS";

export interface Imagen {
    id: number;
    url: string;
    esPrincipal: boolean;
    propiedadId: number;
}

export interface Propiedad {
    id: number;
    titulo: string;
    descripcion: string;
    enVenta: boolean;
    precioVenta: number | null;
    monedaVenta: string | null;
    enAlquiler: boolean;
    precioAlquiler: number | null;
    monedaAlquiler: string | null;
    tipo: TipoPropiedad;
    m2: number;
    ambientes: number;
    habitaciones: number;
    banos: number;
    patio: boolean;
    cochera: boolean;
    activa: boolean;
    imagenes: Imagen[];
}

export interface FiltrosPropiedades {
    operacion?: "venta" | "alquiler";
    tipo?: TipoPropiedad;
}

const API_URL = (import.meta.env.PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/$/, "");

/**
 * Trae propiedades desde GET /propiedades.
 * Manda los filtros como query params (para cuando los implementes en el backend)
 * y además filtra en Astro por si el backend todavía devuelve todas.
 */
export async function getPropiedades(filtros?: FiltrosPropiedades): Promise<Propiedad[]> {
    const params = new URLSearchParams();
    params.set("activa", "true");

    if (filtros?.operacion) params.set("operacion", filtros.operacion);
    if (filtros?.tipo) params.set("tipo", filtros.tipo);

    const res = await fetch(`${API_URL}/propiedades?${params.toString()}`);

    if (!res.ok) {
        throw new Error(`Error al obtener propiedades (${res.status})`);
    }

    const data: Propiedad[] = await res.json();

    // Respaldo mientras el backend todavía no procese los query params:
    // cuando los agregues en Prisma, esto sigue funcionando sin romper nada.
    return data.filter((p) => {
        if (!p.activa) return false;
        if (filtros?.operacion === "venta" && !p.enVenta) return false;
        if (filtros?.operacion === "alquiler" && !p.enAlquiler) return false;
        if (filtros?.tipo && p.tipo !== filtros.tipo) return false;
        return true;
    });
}

/**
 * Trae una propiedad desde GET /propiedades/:id.
 * Devuelve null si no existe (404) o si está inactiva.
 */
export async function getPropiedadById(id: string | number): Promise<Propiedad | null> {
    const res = await fetch(`${API_URL}/propiedades/${encodeURIComponent(String(id))}`);

    if (res.status === 404) return null;
    if (!res.ok) {
        throw new Error(`Error al obtener propiedad ${id} (${res.status})`);
    }

    const data: Propiedad = await res.json();
    return data.activa ? data : null;
}

// ---------- Helpers para mostrar datos limpios en el HTML ----------

export const TIPO_LABELS: Record<TipoPropiedad, string> = {
    CASA: "Casa",
    DEPARTAMENTO: "Departamento",
    LOTE: "Lote",
    OTROS: "Otros",
};

export function getTipoLabel(tipo: TipoPropiedad): string {
    return TIPO_LABELS[tipo] ?? tipo;
}

export function getPortada(propiedad: Propiedad): string | null {
    if (!propiedad.imagenes || propiedad.imagenes.length === 0) return null;
    const principal = propiedad.imagenes.find((img) => img.esPrincipal);
    return (principal ?? propiedad.imagenes[0]).url;
}

export function formatearPrecio(valor: number | null, moneda: string | null): string {
    if (valor == null) return "Consultar";
    const simbolo = moneda === "ARS" ? "$" : "USD";
    return `${simbolo} ${valor.toLocaleString("es-AR")}`;
}

export function getPrecioPrincipal(p: Propiedad): string {
    if (p.enVenta && p.precioVenta != null) {
        return formatearPrecio(p.precioVenta, p.monedaVenta);
    }
    if (p.enAlquiler && p.precioAlquiler != null) {
        return `${formatearPrecio(p.precioAlquiler, p.monedaAlquiler)} / mes`;
    }
    return "Consultar precio";
}

export function getOperacionLabel(p: Propiedad): string {
    if (p.enVenta && p.enAlquiler) return "Venta · Alquiler";
    if (p.enVenta) return "Venta";
    if (p.enAlquiler) return "Alquiler";
    return "Disponible";
}