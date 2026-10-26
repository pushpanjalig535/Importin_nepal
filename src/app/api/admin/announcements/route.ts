import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, isAdminUser, isStaffUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isStaffUser(auth)) {
      return NextResponse.json({ error: 'Unauthorized administrator access required' }, { status: 403 });
    }

    const announcements = await prisma.announcement.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
    });

    return NextResponse.json({ announcements });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to retrieve announcements' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isAdminUser(auth)) {
      return NextResponse.json({ error: 'Super Admin or Admin privileges required' }, { status: 403 });
    }

    const body = await req.json();
    const { title, content, isPublished = true } = body;

    if (!title || !title.trim() || !content || !content.trim()) {
      return NextResponse.json({ error: 'Announcement title and content are required' }, { status: 400 });
    }

    const announcement = await prisma.announcement.create({
      data: {
        title: title.trim(),
        content: content.trim(),
        isPublished: Boolean(isPublished),
        publishedAt: new Date(),
        authorId: auth.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: auth.id,
        action: 'ANNOUNCEMENT_CREATED',
        entityName: 'Announcement',
        entityId: announcement.id,
        newValue: JSON.stringify({ title: announcement.title, isPublished: announcement.isPublished }),
      },
    });

    return NextResponse.json({
      message: 'Announcement successfully created and published',
      announcement,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to create announcement' },
      { status: 500 }
    );
  }
}
