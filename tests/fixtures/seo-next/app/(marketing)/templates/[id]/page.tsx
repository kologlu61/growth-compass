import { getTemplate } from '@/lib/catalog';

export default async function TemplatePage({ params }: { params: { id: string } }) {
  const tpl = await getTemplate(params.id);
  return <main><h1>{tpl.title}</h1><p>{tpl.summary}</p></main>;
}
