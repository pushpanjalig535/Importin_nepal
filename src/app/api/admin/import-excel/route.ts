import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isAdminUser } from '@/lib/auth';
import { importOrdersFromExcel } from '@/lib/excel-importer';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isAdminUser(auth)) {
      return NextResponse.json({ error: 'Admin privileges required to import data' }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'Please select an Excel (.xlsx) file to upload' }, { status: 400 });
    }

    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      return NextResponse.json({ error: 'Only Excel (.xlsx) workbooks are supported' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const summary = await importOrdersFromExcel(buffer, auth.id);

    return NextResponse.json({
      message: `Excel import completed: ${summary.imported} imported, ${summary.skipped} skipped duplicates, ${summary.failed} failed.`,
      summary,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to process Excel workbook' },
      { status: 500 }
    );
  }
}
