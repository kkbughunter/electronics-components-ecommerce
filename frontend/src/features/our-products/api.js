import client from '../../core/api/apiClient';

const unwrap = promise => promise.then(r => r.data.data);
const admin = '/admin/our-products';

const ourProductsApi = {
  list: params => unwrap(client.get('/our-products', { params })),
  detail: productId => unwrap(client.get(`/our-products/${productId}`)),
  adminList: () => unwrap(client.get(admin)),
  get: id => unwrap(client.get(`${admin}/${id}`)),
  save: (id, data) => unwrap(id ? client.put(`${admin}/${id}`, data) : client.post(admin, data)),
  setStatus: (id, published) => unwrap(client.patch(`${admin}/${id}/status`, { published })),
  remove: id => unwrap(client.delete(`${admin}/${id}`)),
};

export default ourProductsApi;
