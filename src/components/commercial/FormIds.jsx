export function FormIds({ record }) {
 return <><input name="id" type="hidden" value={record?.id || ""}/><input name="version" type="hidden" value={record?.version || ""}/></>;
}