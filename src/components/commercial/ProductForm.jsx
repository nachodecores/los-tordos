import AuthForm from "@/components/auth/AuthForm";
import DecimalInput from "@/components/commercial/DecimalInput";
import { saveProduct } from "@/app/admin/commercial-actions";
import { FormIds } from "./CommercePage";

export default function ProductForm({ product }) {
  return <AuthForm action={saveProduct} submitLabel={product ? "Guardar producto" : "Crear producto"}>
    <FormIds record={product} />
    <label>Código interno<input name="sku" defaultValue={product?.sku || ""} required maxLength={60} /></label>
    <label>Nombre<input name="name" defaultValue={product?.name || ""} required maxLength={160} /></label>
    <div className="commerce-form-row">
      <label>Peso por paquete (kg)<DecimalInput decimals={3} name="reference_weight_kg" defaultValue={product?product.nominal_weight_grams==null?'':String(product.nominal_weight_grams/1000):'0.450'} /></label>
      <label>Precio por kg (UYU)<DecimalInput decimals={0} name="price_per_kg" defaultValue={product?product.price_per_kg??'':'1000'} /></label>
    </div>
    <p className="panel-muted">El precio por paquete se calcula como peso × precio por kg al guardar.</p>
  </AuthForm>;
}
