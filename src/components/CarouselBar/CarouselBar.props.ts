import type {
  Field,
  ImageField,
  LinkField,
  ComponentParams,
  ComponentRendering,
} from '@sitecore-content-sdk/nextjs';

export type CardVariantName =
  | 'Default'
  | 'Horizontal'
  | 'Compact'
  | 'TextOnly'
  | 'Featured';

export interface CarouselCardFields {
  Title?: Field<string>;
  Tag?:
    | Field<string>
    | { fields?: { Title?: Field<string>; Name?: Field<string> }; name?: string };
  CardImage?: ImageField;
  CardSubtitle?: Field<string>;
  CardLink?: LinkField;
  [key: string]: unknown;
}

export interface GraphQLFieldEntry {
  name: string;
  jsonValue: unknown;
}

export interface CarouselChildItem {
  id?: string;
  name?: string;
  displayName?: string;
  templateName?: string;
  template?: { name?: string };
  url?: string;
  fields?: CarouselCardFields | GraphQLFieldEntry[];
}

export type CarouselDataField =
  | CarouselChildItem[]
  | {
      id?: string;
      name?: string;
      displayName?: string;
      url?: string;
      fields?: Record<string, unknown>;
    }
  | Field<string>
  | string;

export type CarouselBarParams = ComponentParams & {
  CardVariant?: CardVariantName | string;
  Eyebrow?: string;
  Header?: string;
};

export interface CarouselBarProps {
  rendering: ComponentRendering & { params: CarouselBarParams };
  params: CarouselBarParams;
  page?: {
    locale?: string;
    mode?: { isEditing?: boolean };
  };
  fields?: {
    Eyebrow?: Field<string>;
    Header?: Field<string>;
    CarouselData?: CarouselDataField;
    items?: CarouselChildItem[];
    children?: CarouselChildItem[];
  };
  resolvedItems?: CarouselChildItem[];
}