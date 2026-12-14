import { ReciboForm } from '../ReciboForm';

/** `?propiedad=` y `?cobro=` (una cuota de Por cobrar) lo dejan precargado. */
export default async function NuevoReciboPage({
  searchParams,
}: {
  searchParams: Promise<{ propiedad?: string; cobro?: string }>;
}) {
  const { propiedad, cobro } = await searchParams;
  return <ReciboForm propiedadInicial={propiedad} cobroInicial={cobro} />;
}
