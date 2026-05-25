export type Contact = {
  fullName: string;
  email: string;
  phone: string;
};

export type Shipping = {
  streetAddress: string;
  city: string;
  state: string;
  zip: string;
  country: "US";
};

export type CreateSessionRequest = {
  tierPriceId: string;
  addonPriceId: string | null;
  contact: Contact;
  shipping: Shipping;
};

export type CreateSessionResponse = {
  clientSecret: string;
  paymentIntentId: string;
};

/**
 * Empty BuyerSelection used to seed React state on the checkout page.
 * `country` is locked to "US" for V1.
 */
export const emptyContact: Contact = {
  fullName: "",
  email: "",
  phone: "",
};

export const emptyShipping: Shipping = {
  streetAddress: "",
  city: "",
  state: "",
  zip: "",
  country: "US",
};
