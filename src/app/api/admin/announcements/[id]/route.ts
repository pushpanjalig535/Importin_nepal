import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, isAdminUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isAdminUser(auth)) {
      return NextResponse.json({ error: 'Super Admin or Admin privileges required' }, { status: 403 });
    }

    const { id } = params;
    const body = await req.json();
    const { title, content, isPublished } = body;

    const existing = await prisma.announcement.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Announcement not found' }, { status: 404 });
    }

    const dataToUpdate: any = {};
    if (title !== undefined) dataToUpdate.title = title.trim();
    if (content !== undefined) dataToUpdate.content = content.trim();
    if (isPublished !== undefined) {
      dataToUpdate.isPublished = Boolean(isPublished);
      // If publishing for the first time or republishing
      if (Boolean(isPublished) && !existing.isPublished) {
        dataToUpdate.publishedAt = new Date();
      }
    }

    const updated = await prisma.announcement.update({
      where: { id },
      data: dataToUpdate,
    });

    await prisma.auditLog.create({
      data: {
        userId: auth.id,
        action: 'ANNOUNCEMENT_UPDATED',
        entityName: 'Announcement',
        entityId: id,
        oldValue: JSON.stringify({ title: existing.title, isPublished: existing.isPublished }),
        newValue: JSON.stringify(dataToUpdate),
      },
    });

    return NextResponse.json({
      message: 'Announcement updated successfully',
      announcement: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to update announcement' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isAdminUser(auth)) {
      return NextResponse.json({ error: 'Super Admin or Admin privileges required' }, { status: 403 });
    }

    const { id } = params;

    const existing = await prisma.announcement.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Announcement not found' }, { status: 404 });
    }

    await prisma.announcement.delete({
      where: { id },
    });

    await prisma.auditLog.create({
      data: {
        userId: auth.id,
        action: 'ANNOUNCEMENT_DELETED',
        entityName: 'Announcement',
        entityId: id,
        oldValue: JSON.stringify({ title: existing.title }),
      },
    });

    return NextResponse.json({
      message: 'Announcement deleted successfully',
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to delete announcement' },
      { status: 500 }
    );
  }
}
