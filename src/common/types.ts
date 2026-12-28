import { CrStatus } from "../models/cr.models"

export type CrStatusUpdated = {
  id: string,
  status: 'APPROVED' | 'REJECTED'
}