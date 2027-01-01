import type {
  ComponentParams,
  ComponentRendering,
  Field,
  ImageField,
  LinkField,
} from '@sitecore-content-sdk/nextjs';

export type CardVariantName = string;

export type CarouselResolutionMode = 'datasource' | 'included' | 'related';

export interface CarouselCardFields {
  Title?: Field<string>;
  CardSubtitle?: Field<string>;
  CardImage?: ImageField;
  CardLink?: LinkField;
  Tag?: {
    fields?: {
      Title?: Field<string>;
      Name?: Field<string>;
    };
    name?: string;
    displayName?: string;
  };
  [key: string]: unknown;
}

export interface CarouselChildItem {
  id?: string;
  name?: string;
  displayName?: string;
  templateName?: string;
  url?: string;
  fields?: CarouselCardFields;
}

export interface EntityCarouselApiResponse {
  items: CarouselChildItem[];
  resolvedCardVariant?: string;
}

export interface CarouselBarFields {
  Eyebrow?: Field<string>;
  Header?: Field<string>;
  CardLink?: LinkField;
  CarouselData?: CarouselChildItem[];
  Items?: CarouselChildItem[];
}

export type CarouselBarParams = ComponentParams & {
  CardVariant?: string;
  ChildTemplate?: string;
  Limit?: string;
};

export interface CarouselBarProps {
  rendering?: ComponentRendering & { params?: CarouselBarParams };
  params?: CarouselBarParams;
  fields?: CarouselBarFields;
  page?: {
    locale?: string;
    mode?: {
      isEditing?: boolean;
      isPreview?: boolean;
      isNormal?: boolean;
    };
  };
}