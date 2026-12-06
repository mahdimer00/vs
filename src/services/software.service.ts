import { apiRequest } from "@/services/apiClient";

export type SoftwareRequestPayload = {
  name?: string;
  phone: string;
  wilaya?: string;
  businessType?: string;
  softwareNeed?: string;
  devices?: string;
  printer?: string;
  budget?: string;
  notes?: string;
};

export const softwareService = {
  requestSoftware(payload: SoftwareRequestPayload) {
    return apiRequest<{ success: boolean }>("/api/request-software", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};
