import type {
  RichTextField,
  ComponentParams,
  ComponentRendering,
} from '@sitecore-content-sdk/nextjs';

export interface FieldRichTextProps {
  rendering: ComponentRendering & { params: ComponentParams };
  params: ComponentParams;
  fields?: Record<string, RichTextField>;
}