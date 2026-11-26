const instantFromIndiaLocal = (value) => value ? new Date(`${value.length === 16 ? `${value}:00` : value}+05:30`).toISOString() : null;

export const emptyEventForm = () => ({
  name: "", description: "", startAt: "", endAt: "", showAmounts: false,
  prizes: [
    { position: 1, qualifyingAmount: "15000", prizeText: "Free any one Microcontroller", productId: "" },
    { position: 2, qualifyingAmount: "13000", prizeText: "Free any one actuator", productId: "" },
    { position: 3, qualifyingAmount: "10000", prizeText: "Free any one sensor", productId: "" },
  ],
});

export const validateEventForm = (form) => {
  if (!form.name?.trim() || !form.description?.trim() || !form.startAt || !form.endAt) return "Complete the event name, description and dates";
  if (new Date(instantFromIndiaLocal(form.endAt)) <= new Date(instantFromIndiaLocal(form.startAt))) return "Event end must be after its start";
  const amounts = form.prizes.map(prize => Number(prize.qualifyingAmount));
  if (amounts.some(amount => !Number.isFinite(amount) || amount <= 0) || !(amounts[0] > amounts[1] && amounts[1] > amounts[2])) return "Prize amounts must decrease from first to third";
  if (form.prizes.some(prize => !prize.prizeText?.trim() || !Number(prize.productId))) return "Each prize needs text and a linked product";
  return "";
};

export const toEventRequest = (form) => ({
  name: form.name.trim(), description: form.description.trim(),
  startAt: instantFromIndiaLocal(form.startAt), endAt: instantFromIndiaLocal(form.endAt),
  showAmounts: Boolean(form.showAmounts),
  prizes: form.prizes.map(prize => ({ position: prize.position, qualifyingAmount: Number(prize.qualifyingAmount), prizeText: prize.prizeText.trim(), productId: Number(prize.productId) })),
});

export const isEditable = status => !["COMPLETED", "CANCELLED"].includes(status);

export const eventToForm = event => {
  const indiaLocal = value => {
    const date = new Date(value); date.setMinutes(date.getMinutes() + 330);
    return date.toISOString().slice(0, 16);
  };
  return { name: event.name, description: event.description, startAt: indiaLocal(event.startAt), endAt: indiaLocal(event.endAt),
    showAmounts: event.showAmounts, prizes: event.prizes.map(prize => ({ ...prize, qualifyingAmount: String(prize.qualifyingAmount), productId: String(prize.productId) })) };
};
