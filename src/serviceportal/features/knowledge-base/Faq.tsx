
import ErrorBoundary from '../../shared/errorboundary/ErrorBoundary.tsx'
import { RenderPdf } from '../../shared/help/RenderPdf.tsx';

const Faq = () => {
  return (
    <div className="nz-wh-100 nz-d-flex-column">
      <ErrorBoundary>
        <RenderPdf
          uniqueName="faq-page"
          headerText="[Knowledgebase] Frequently Asked Questions"
          bucketName="n20-bucket-01"
          baseFolder="sm"
          fileName="/help/help-faq-service.pdf"
          downloadFileName="help-faq-service.pdf"
        />
      </ErrorBoundary>
    </div>
  );
};

export { Faq };
export default Faq;
