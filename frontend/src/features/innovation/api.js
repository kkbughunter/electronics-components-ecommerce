import client from '../../core/api/apiClient';
const unwrap = promise => promise.then(r => r.data.data);
const admin = '/admin/innovation';
export default {
  list: params => unwrap(client.get('/innovation', { params })),
  detail: slug => unwrap(client.get(`/innovation/${encodeURIComponent(slug)}`)),
  byProduct: id => unwrap(client.get(`/innovation/product/${id}`)),
  adminList: () => unwrap(client.get(admin)),
  get: id => unwrap(client.get(`${admin}/${id}`)),
  save: (id, data) => unwrap(id ? client.put(`${admin}/${id}`, data) : client.post(admin, data)),
  publish: (id, version) => unwrap(client.post(`${admin}/${id}/publish`, { version })),
  unpublish: (id, version) => unwrap(client.post(`${admin}/${id}/unpublish`, { version })),
  preview: id => unwrap(client.get(`${admin}/${id}/preview`)),
  media: id => unwrap(client.get(`${admin}/${id}/media`)),
  upload: (id, files) => { const form = new FormData(); Array.from(files).forEach(f => form.append('files', f)); return unwrap(client.post(`${admin}/${id}/media`, form)); },
  deleteMedia: (id, uploadId) => unwrap(client.delete(`${admin}/${id}/media/${uploadId}`)),
};
