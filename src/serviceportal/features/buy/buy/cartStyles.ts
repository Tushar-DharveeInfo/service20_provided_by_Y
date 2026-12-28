import type { CSSProperties } from 'react';

export const CART_FONT_FAMILY = "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif";

// ─── Shared tokens (mirror FormElementsRenderer's look & feel) ────────────────

export const cartStyles = {
  // Card shell
  card: {
    border: '1px solid #e0e0e0',
    borderRadius: '6px',
    backgroundColor: '#ffffff',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    fontFamily: CART_FONT_FAMILY,
    overflow: 'hidden',
  } satisfies CSSProperties,

  // Card header bar (matches FormElementsRenderer topPane)
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 12px',
    borderBottom: '1px solid #d8dde6',
    backgroundColor: '#f0f2f5',
  } satisfies CSSProperties,

  cardTitle: {
    margin: 0,
    fontSize: '13px',
    fontWeight: 600 as const,
    color: '#2c3e50',
    fontFamily: CART_FONT_FAMILY,
    flex: '1 1 auto',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  } satisfies CSSProperties,

  cardSubtitle: {
    margin: 0,
    fontSize: '11px',
    fontWeight: 500 as const,
    color: '#7f8c8d',
    fontFamily: CART_FONT_FAMILY,
  } satisfies CSSProperties,

  // Card body
  cardBody: {
    padding: '10px 12px',
  } satisfies CSSProperties,

  // Section heading (matches FormElementsRenderer sectionTitle)
  sectionTitle: {
    margin: '0 0 8px 0',
    fontFamily: CART_FONT_FAMILY,
    fontSize: '11px',
    fontWeight: 600 as const,
    color: '#34495e',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
    borderBottom: '2px solid #3498db',
    paddingBottom: '3px',
  } satisfies CSSProperties,

  // Product image (full size — SelectedProductPane)
  productImage: {
    width: '80px',
    height: '80px',
    objectFit: 'contain' as const,
    borderRadius: '4px',
    border: '1px solid #e8e8e8',
    backgroundColor: '#fafafa',
    padding: '4px',
    flexShrink: 0,
  } satisfies CSSProperties,

  // Product image (compact — CatalogPane / CartPane)
  productImageSmall: {
    width: '40px',
    height: '40px',
    objectFit: 'contain' as const,
    borderRadius: '4px',
    border: '1px solid #e8e8e8',
    backgroundColor: '#fafafa',
    padding: '2px',
    flexShrink: 0,
  } satisfies CSSProperties,

  imagePlaceholder: {
    width: '80px',
    height: '80px',
    borderRadius: '4px',
    border: '1px solid #e8e8e8',
    backgroundColor: '#f5f5f5',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '24px',
    color: '#bdc3c7',
    flexShrink: 0,
  } satisfies CSSProperties,

  imagePlaceholderSmall: {
    width: '40px',
    height: '40px',
    borderRadius: '4px',
    border: '1px solid #e8e8e8',
    backgroundColor: '#f5f5f5',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '14px',
    color: '#bdc3c7',
    flexShrink: 0,
  } satisfies CSSProperties,

  // Price badge
  priceBadge: {
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: '12px',
    backgroundColor: '#eaf4fd',
    border: '1px solid #b3d9f5',
    color: '#1a6fa3',
    fontSize: '13px',
    fontWeight: 700 as const,
    fontFamily: CART_FONT_FAMILY,
  } satisfies CSSProperties,

  // Description text
  descriptionText: {
    margin: '4px 0 0 0',
    fontSize: '12px',
    color: '#555e6e',
    fontFamily: CART_FONT_FAMILY,
    lineHeight: 1.45,
  } satisfies CSSProperties,

  // SKU text
  skuText: {
    margin: 0,
    fontSize: '11px',
    color: '#95a5a6',
    fontFamily: CART_FONT_FAMILY,
  } satisfies CSSProperties,

  // Controls grid
  controlsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
    gap: '8px',
    marginTop: '10px',
  } satisfies CSSProperties,

  // Buttons row
  buttonsRow: {
    display: 'flex',
    gap: '6px',
    marginTop: '10px',
    flexWrap: 'wrap' as const,
  } satisfies CSSProperties,

  // Primary button (Add To Cart)
  btnPrimary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '5px 14px',
    border: 'none',
    borderRadius: '4px',
    backgroundColor: '#3498db',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: 600 as const,
    fontFamily: CART_FONT_FAMILY,
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
    lineHeight: 1.4,
  } satisfies CSSProperties,

  // Secondary button (Update, Details)
  btnSecondary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '5px 14px',
    border: '1px solid #3498db',
    borderRadius: '4px',
    backgroundColor: '#ffffff',
    color: '#3498db',
    fontSize: '12px',
    fontWeight: 600 as const,
    fontFamily: CART_FONT_FAMILY,
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
    lineHeight: 1.4,
  } satisfies CSSProperties,

  // Danger button (Remove)
  btnDanger: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '5px 14px',
    border: '1px solid #e74c3c',
    borderRadius: '4px',
    backgroundColor: '#ffffff',
    color: '#e74c3c',
    fontSize: '12px',
    fontWeight: 600 as const,
    fontFamily: CART_FONT_FAMILY,
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
    lineHeight: 1.4,
  } satisfies CSSProperties,

  // Checkout / prominent action button
  btnCheckout: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '7px 20px',
    border: 'none',
    borderRadius: '4px',
    backgroundColor: '#27ae60',
    color: '#ffffff',
    fontSize: '13px',
    fontWeight: 700 as const,
    fontFamily: CART_FONT_FAMILY,
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
    lineHeight: 1.4,
    width: '100%',
  } satisfies CSSProperties,

  // Pane container
  paneContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    height: '100%',
    overflow: 'hidden',
    border: '1px solid #e0e0e0',
    borderRadius: '6px',
    backgroundColor: '#ffffff',
    fontFamily: CART_FONT_FAMILY,
  } satisfies CSSProperties,

  // Pane header bar
  paneHeader: {
    padding: '8px 12px',
    borderBottom: '1px solid #d8dde6',
    backgroundColor: '#f0f2f5',
    borderRadius: '6px 6px 0 0',
    flexShrink: 0,
  } satisfies CSSProperties,

  paneTitle: {
    margin: 0,
    fontSize: '13px',
    fontWeight: 600 as const,
    color: '#2c3e50',
    fontFamily: CART_FONT_FAMILY,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
  } satisfies CSSProperties,

  // Pane scroll area
  paneScroll: {
    flex: '1 1 auto',
    overflowY: 'auto' as const,
    overflowX: 'hidden' as const,
    padding: '6px 10px 6px 6px', // extra right padding prevents scrollbar overlap
    display: 'grid',
    gap: '6px',
    alignContent: 'start',
  } satisfies CSSProperties,

  // Pane footer
  paneFooter: {
    padding: '8px 12px',
    borderTop: '1px solid #d8dde6',
    backgroundColor: '#f0f2f5',
    borderRadius: '0 0 6px 6px',
    flexShrink: 0,
  } satisfies CSSProperties,

  // Empty state
  emptyState: {
    padding: '24px',
    textAlign: 'center' as const,
    color: '#95a5a6',
    fontSize: '13px',
    fontFamily: CART_FONT_FAMILY,
  } satisfies CSSProperties,

  // Modal overlay
  modalOverlay: {
    position: 'fixed' as const,
    inset: 0,
    backgroundColor: 'rgba(17,24,39,0.55)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    padding: '16px',
  } satisfies CSSProperties,

  // Modal dialog box (80% viewport)
  modalDialog: {
    position: 'relative' as const,
    width: '80vw',
    height: '80vh',
    backgroundColor: '#ffffff',
    borderRadius: '8px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
    display: 'flex',
    flexDirection: 'column' as const,
    overflow: 'hidden',
  } satisfies CSSProperties,

  modalHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 16px',
    borderBottom: '1px solid #e0e0e0',
    backgroundColor: '#f0f2f5',
    flexShrink: 0,
  } satisfies CSSProperties,

  modalTitle: {
    margin: 0,
    fontSize: '14px',
    fontWeight: 600 as const,
    color: '#2c3e50',
    fontFamily: CART_FONT_FAMILY,
  } satisfies CSSProperties,

  modalCloseBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    border: 'none',
    borderRadius: '4px',
    backgroundColor: 'transparent',
    color: '#555',
    cursor: 'pointer',
    fontSize: '18px',
    lineHeight: 1,
    flexShrink: 0,
  } satisfies CSSProperties,

  modalContent: {
    flex: '1 1 auto',
    overflow: 'hidden',
  } satisfies CSSProperties,
};
