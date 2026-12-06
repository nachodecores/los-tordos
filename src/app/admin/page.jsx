import {redirect} from 'next/navigation';
export default async function AdminPage({searchParams}){
 const params=await searchParams;
 const month=params?.month??params?.income_month??params?.ranking_month;
 redirect(typeof month==='string'&&/^\d{4}-\d{2}$/.test(month)?`/admin/dashboard?${new URLSearchParams({month})}`:'/admin/dashboard');
}