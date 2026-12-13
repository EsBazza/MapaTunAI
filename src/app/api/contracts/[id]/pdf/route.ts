import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isValidProjectId, jsonError } from '@/lib/api';
import { directDocumentUrl } from '@/lib/documents';

/** Read-only: documents are filled in by the offline sync, never by a request. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const contractId = decodeURIComponent(id).trim();
    if (!isValidProjectId(contractId)) {
      return jsonError(400, 'That is not a valid contract ID.');
    }
    const searchParams = request.nextUrl.searchParams;
    const shouldRedirect = searchParams.get('redirect') === 'true';

    const contractDoc = await prisma.contractDocument.findUnique({
      where: { projectId: contractId },
      include: {
        engineerSignature: true,
        project: {
          select: {
            id: true,
            name: true,
            budgetPHP: true,
            contractorRaw: true,
          },
        },
      },
    });

    if (!contractDoc) {
      return Response.json(
        {
          projectId: contractId,
          extractionStatus: 'PENDING',
          message: 'Contract document not yet parsed for this project.',
        },
        { status: 404 }
      );
    }

    const realPdfUrl = directDocumentUrl(contractDoc);

    if (shouldRedirect && realPdfUrl) {
      return NextResponse.redirect(realPdfUrl, 307);
    }

    return Response.json({
      contractDocument: contractDoc,
      directPdfUrl: realPdfUrl,
    });
  } catch (error) {
    console.error('Error fetching contract PDF data:', error);
    return Response.json(
      { error: 'Failed to fetch contract document' },
      { status: 500 }
    );
  }
}
