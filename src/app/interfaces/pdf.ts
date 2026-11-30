export interface pdfcompra{
    compraId: string;
    qrCodigo: string;
    emailContacto: string;
    peliculaNombre: string;
    salaNombre: string;
    horarioTexto: string;
    entradas: { nombre: string; detalle?: string; cantidad: number; precio: number }[];
    candies: { nombre: string; cantidad: number; precio: number }[];
    total: number;
}