import type { HealthStatus } from "@/lib/api/types"

const apiBaseUrl =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000/api/v1"

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message)
    this.name = "ApiError"
  }
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(new URL(path, apiBaseUrl), {
    headers: { Accept: "application/json" },
  })

  if (!response.ok) {
    throw new ApiError("The API request could not be completed.", response.status)
  }

  return response.json() as Promise<T>
}

export const apiClient = {
  getLiveHealth: () => getJson<HealthStatus>("/health/live"),
  getReadyHealth: () => getJson<HealthStatus>("/health/ready"),
}
