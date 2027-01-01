'use client';

import { RichText, Text } from '@sitecore-content-sdk/nextjs';
import { getDatasource } from 'lib/component-props';
import { useState } from 'react';
import type { FAQProps } from './faq.props';

export const Default = ({ fields, params, page }: FAQProps) => {
  const categories = getDatasource(fields)?.children?.results ?? [];
  const editing = page.mode.isEditing;
  const isArabic = page.locale?.startsWith('ar');

  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [openId, setOpenId] = useState<string | null>(
    categories[0]?.children?.results?.[0]?.id ?? null
  );

  if (!categories.length) {
    return editing ? <div>FAQ</div> : null;
  }

  const filteredCategories = categories
    .filter(
      (category) =>
        activeCategory === 'all' || category.id === activeCategory
    )
    .map((category) => ({
      ...category,
      items: (category.children?.results ?? []).filter((item) => {
        const question = item.question?.jsonValue?.value ?? '';
        const answer = item.answer?.jsonValue?.value ?? '';

        return `${question} ${answer.replace(/<[^>]*>/g, ' ')}`
          .toLowerCase()
          .includes(search.trim().toLowerCase());
      }),
    }))
    .filter((category) => category.items.length > 0);

  return (
    <div
      id={params.RenderingIdentifier}
      className={`component faq ${params.styles || ''}`}
    >
      <div className="component-content">
        <form
          className="mb-5 flex max-w-2xl"
          onSubmit={(event) => event.preventDefault()}
          role="search"
        >
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={
              isArabic ? 'ابحث عن سؤال' : 'Search questions'
            }
            aria-label={isArabic ? 'بحث' : 'Search questions'}
            className="min-w-0 flex-1 border border-gray-300 px-4 py-3"
          />

          <button
            type="submit"
            className="bg-[#d64012] px-6 py-3 text-white"
          >
            {isArabic ? 'بحث' : 'Search'}
          </button>
        </form>

        <div className="mb-10 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            aria-pressed={activeCategory === 'all'}
            className={`border px-4 py-2 text-sm ${
              activeCategory === 'all'
                ? 'bg-[#15151a] text-white'
                : 'border-gray-300 bg-white text-black'
            }`}
          >
            {isArabic ? 'الكل' : 'All'}
          </button>

          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setActiveCategory(category.id)}
              aria-pressed={activeCategory === category.id}
              className={`border px-4 py-2 text-sm ${
                activeCategory === category.id
                  ? 'bg-[#15151a] text-white'
                  : 'border-gray-300 bg-white text-black'
              }`}
            >
              {category.title?.jsonValue?.value}
            </button>
          ))}
        </div>

        {filteredCategories.map((category) => (
          <section key={category.id} className="mb-8">
            <h2 className="mb-3 text-2xl font-semibold">
              {category.title?.jsonValue && (
                <Text field={category.title.jsonValue} />
              )}
            </h2>

            {category.items.map((item) => {
              const isOpen = editing || openId === item.id;

              return (
                <div
                  key={item.id}
                  className="border-b border-gray-300"
                >
                  <h3>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpenId(isOpen ? null : item.id)
                      }
                      className="flex w-full items-center justify-between gap-4 py-4 text-start font-semibold"
                    >
                      {item.question?.jsonValue && (
                        <Text field={item.question.jsonValue} />
                      )}

                      <span
                        aria-hidden="true"
                        className="text-xl text-[#d64012]"
                      >
                        {isOpen ? '−' : '+'}
                      </span>
                    </button>
                  </h3>

                  {isOpen && (
                    <div className="pb-5 text-[#393939]">
                      {item.answer?.jsonValue && (
                        <RichText field={item.answer.jsonValue} />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        ))}

        {!filteredCategories.length && (
          <p>{isArabic ? 'لا توجد نتائج' : 'No results found.'}</p>
        )}
      </div>
    </div>
  );
};