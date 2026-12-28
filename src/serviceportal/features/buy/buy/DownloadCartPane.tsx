import { useEffect, useState } from 'react';
import { cartStyles } from '../../buy/buy/cartStyles'; 

export interface IDownloadCart {
  Mfg: string;  //device mfg
  ProdNo: string;
  EQID: string; // a 7 character long random string
  Filename: string; // a filename with extension, e.g. "image.png"
}

export interface IDownloadCartPaneProp {
  thisCart?: IDownloadCart[];
  onDownload?: () => void;
  onDeleteFromCart?: (eqid: string) => void;
  onAddToCart?: (item: IDownloadCart) => void;
}

/** Keep a stable presentation order using Mfg + ProdNo + EQID. */
function sortCart(items: IDownloadCart[]): IDownloadCart[] {
  return [...items].sort((a, b) => {
    const keyA = `${a.Mfg}|${a.ProdNo}|${a.EQID}`.toLowerCase();
    const keyB = `${b.Mfg}|${b.ProdNo}|${b.EQID}`.toLowerCase();
    return keyA.localeCompare(keyB);
  });
}

function DownloadCartCard({ item, onDeleteFromCart, onAddToCart }: { item: IDownloadCart; onDeleteFromCart?: (eqid: string) => void; onAddToCart?: (item: IDownloadCart) => void }) {
  const safeMfg = typeof item.Mfg === 'string' && item.Mfg.trim().length > 0 ? item.Mfg.trim() : '(Unknown manufacturer)';
  const safeProdNo = typeof item.ProdNo === 'string' && item.ProdNo.trim().length > 0 ? item.ProdNo.trim() : '(Unknown product)';
  const safeEqid = typeof item.EQID === 'string' && item.EQID.trim().length > 0 ? item.EQID.trim() : '(No EQID)';
  const safeFilename = typeof item.Filename === 'string' && item.Filename.trim().length > 0 ? item.Filename.trim() : '(No file name)';

  return (
    <div
      style={{
        ...cartStyles.card,
        position: 'relative',
        overflow: 'visible',
        display: 'grid',
        gap: '8px',
        padding: '10px 12px',
        backgroundColor: '#ffffff',
        borderRadius: '8px',
        border: '1px solid #d7e0ea',
        boxShadow: '0 2px 10px rgba(15, 23, 42, 0.06)',
      }}
      role="listitem"
    >
      {onDeleteFromCart !== undefined && (
        <button
          type="button"
          title="Remove from cart"
          aria-label={`Remove ${safeProdNo} from cart`}
          onClick={() => onDeleteFromCart(item.EQID)}
          style={{
            position: 'absolute',
            top: '6px',
            right: '6px',
            width: '20px',
            height: '20px',
            borderRadius: '999px',
            border: '1px solid #f1b7b7',
            backgroundColor: '#fff7f7',
            color: '#b42318',
            fontSize: '13px',
            fontWeight: 700,
            lineHeight: 1,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2,
          }}
        >
          ×
        </button>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          minWidth: 0,
          paddingRight: onDeleteFromCart !== undefined ? '24px' : '0',
        }}
      >
        <span
          style={{
            fontSize: '13px',
            fontWeight: 700,
            color: '#1f2f43',
            minWidth: 0,
            textOverflow: 'ellipsis',
            overflow: 'hidden',
            whiteSpace: 'nowrap',
            fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
          }}
          title={safeProdNo}
        >
          {safeProdNo}
        </span>

        <span
          title={safeEqid}
          style={{
            marginLeft: 'auto',
            fontSize: '11px',
            color: '#173a5e',
            border: '1px solid #bfd0e3',
            backgroundColor: '#f6fbff',
            borderRadius: '999px',
            padding: '2px 8px',
            whiteSpace: 'nowrap',
            fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
          }}
        >
          EQID: {safeEqid}
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '70px minmax(0, 1fr)',
          gap: '6px 10px',
          alignItems: 'start',
          fontSize: '12px',
          lineHeight: 1.35,
          color: '#334155',
          fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
        }}
      >
        <span style={{ fontWeight: 700, color: '#3b556f' }}>Mfg</span>
        <span>{safeMfg}</span>

        <span style={{ fontWeight: 700, color: '#3b556f' }}>ProdNo</span>
        <span>{safeProdNo}</span>

        <span style={{ fontWeight: 700, color: '#3b556f' }}>Filepath</span>
        <span style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{safeFilename}</span>
      </div>
    </div>
  );
}

export function DownloadCartPane({ thisCart, onDownload, onDeleteFromCart }: IDownloadCartPaneProp) {
  const [cart, setCart] = useState<IDownloadCart[]>(() => {
    if (Array.isArray(thisCart)) {
      return [...thisCart];
    }
    return [];
  });

  useEffect(() => {
    if (Array.isArray(thisCart)) {
      setCart([...thisCart]);
      return;
    }
    setCart([]);
  }, [thisCart]);

  function handleCheckout() {
    onDownload?.();
  }

  const sorted = sortCart(cart);
  const checkoutButtonDisabled = cart.length === 0;

  return (
    <div id="DownloadCartPane" style={cartStyles.paneContainer}>
      <div style={cartStyles.paneHeader}>
        <p style={cartStyles.paneTitle}>Download Cart ({cart.length})</p>
      </div>

      <div style={{ ...cartStyles.paneFooter, borderTop: 'none', borderBottom: '1px solid #d8dde6', borderRadius: 0 }}>

        <button
          type="button"
          style={{
            ...cartStyles.btnCheckout,
            opacity: checkoutButtonDisabled ? 0.5 : 1,
            cursor: checkoutButtonDisabled ? 'not-allowed' : 'pointer',
          }}
          onClick={handleCheckout}
          disabled={checkoutButtonDisabled}
          aria-label={`Download ${cart.length} item${cart.length !== 1 ? 's' : ''}`}
        >
          Download <span>{cart.length} File{cart.length !== 1 ? 's' : ''}</span>

        </button>
      </div>

      <div style={cartStyles.paneScroll} role="list" aria-label="Download cart items">
        {sorted.length === 0 ? (
          <div style={cartStyles.emptyState}>Your download cart is empty.</div>
        ) : (
          sorted.map((item) => (
            <DownloadCartCard
              key={item.EQID}
              item={item}
              onDeleteFromCart={onDeleteFromCart}
            />
          ))
        )}
      </div>

      <div style={cartStyles.paneFooter}>
        <button
          type="button"
          style={{
            ...cartStyles.btnCheckout,
            opacity: checkoutButtonDisabled ? 0.5 : 1,
            cursor: checkoutButtonDisabled ? 'not-allowed' : 'pointer',
          }}
          onClick={handleCheckout}
          disabled={checkoutButtonDisabled}
          aria-label={`Download ${cart.length} item${cart.length !== 1 ? 's' : ''}`}
        >
          Download <span>{cart.length} File{cart.length !== 1 ? 's' : ''}</span>
        </button>
      </div>
    </div>
  );
}
