import { File, FileArchive, FileAudio, FileImage, FileSpreadsheet, FileText, FileVideo, type LucideIcon } from 'lucide-react';
import { PDF_TYPE } from './limits';

const BY_TOP_LEVEL = new Map<string, LucideIcon>([
  ['image', FileImage],
  ['video', FileVideo],
  ['audio', FileAudio],
  ['text', FileText],
]);

const BY_TYPE = new Map<string, LucideIcon>([
  [PDF_TYPE, FileText],
  ['application/msword', FileText],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', FileText],
  ['application/vnd.ms-excel', FileSpreadsheet],
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', FileSpreadsheet],
  ['text/csv', FileSpreadsheet],
  ['application/zip', FileArchive],
  ['application/x-zip-compressed', FileArchive],
  ['application/gzip', FileArchive],
  ['application/x-7z-compressed', FileArchive],
  ['application/x-rar-compressed', FileArchive],
]);

export const fileIcon = (mimeType: string): LucideIcon =>
  BY_TYPE.get(mimeType) ?? BY_TOP_LEVEL.get(mimeType.split('/')[0]) ?? File;
