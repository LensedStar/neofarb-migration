import { getCollection, getEntry, type CollectionEntry } from 'astro:content';

type PageData = CollectionEntry<'pages'>['data'];

export async function getPage<Id extends PageData['page']>(id: Id): Promise<Extract<PageData, { page: Id }>> {
  const data = (await getEntry('pages', id))?.data;
  if (data?.page !== id) throw new Error(`pages: нет файла ${id}.yaml с page: ${id}`);
  return data as Extract<PageData, { page: Id }>;
}

export async function getVideos(placement: CollectionEntry<'videos'>['data']['placement'][number]) {
  return getCollection('videos', ({ data }) => data.placement.includes(placement));
}
