import api from "../../../core/api/apiClient";

export async function get(path) { return (await api.get(path)).data.data; }
export async function save(path, body, method = "post") { return (await api[method](path, body)).data.data; }
export async function downloadBill(id) {
  let response;
  try { response = await api.get(`/orders/${id}/invoice.pdf`, { responseType: "blob" }); }
  catch (error) {
    if (error.response?.data instanceof Blob) {
      try { error.response.data = JSON.parse(await error.response.data.text()); } catch { /* Keep the HTTP error if the response is not JSON. */ }
    }
    throw error;
  }
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url; link.download = `invoice-${id}.pdf`; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
