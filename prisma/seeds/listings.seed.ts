import type { Prisma } from '@prisma/client';
import listingsData from '../../src/data/listings.json';
import type { Listing } from '../../src/types/listing';

export async function seedListings(tx: Prisma.TransactionClient) {
  const listings = listingsData as Listing[];
  let imageCount = 0;

  for (const item of listings) {
    const baseData = {
      slug: item.slug,
      sellerId: item.sellerId,
      courseCode: item.courseCode,
      category: item.category,
      title: item.title,
      description: item.description,
      price: item.price,
      condition: item.condition,
      listingType: item.listingType,
      allowVietqr: item.listingType === 'SELL',
      allowDirectPay: true,
      status: item.status,
      meetingPointIds: item.meetingPointIds,
      campusZone: item.campusZone,
      viewCount: item.viewCount,
      createdAt: new Date(item.createdAt),
      isbn: item.category === 'TEXTBOOK' ? item.isbn : null,
      edition: item.category === 'TEXTBOOK' ? item.edition : null,
      authors: item.category === 'TEXTBOOK' ? item.authors : [],
      hasNotes: item.category === 'TEXTBOOK' ? item.hasNotes : null,
      publishYear: item.category === 'TEXTBOOK' ? item.publishYear : null,
      brand: item.category === 'STUDY_DEVICE' ? item.brand : null,
      model: item.category === 'STUDY_DEVICE' ? item.model : null,
      warrantyMonths: item.category === 'STUDY_DEVICE' ? item.warrantyMonths : null,
      accessoriesIncluded:
        item.category === 'STUDY_DEVICE' ? item.accessoriesIncluded : [],
      subjectArea: item.category === 'LAB_KIT' ? item.subjectArea : null,
      componentList: item.category === 'LAB_KIT' ? item.componentList : [],
      safetyChecked: item.category === 'LAB_KIT' ? item.safetyChecked : null,
    };

    await tx.listing.upsert({
      where: { id: item.id },
      update: baseData,
      create: {
        id: item.id,
        ...baseData,
      },
    });

    for (const img of item.images) {
      await tx.listingImage.upsert({
        where: { id: img.id },
        update: {
          listingId: item.id,
          imageUrl: img.imageUrl,
          isPrimary: img.isPrimary,
          sortOrder: img.sortOrder,
        },
        create: {
          id: img.id,
          listingId: item.id,
          imageUrl: img.imageUrl,
          isPrimary: img.isPrimary,
          sortOrder: img.sortOrder,
        },
      });
      imageCount += 1;
    }
  }

  return { listings: listings.length, images: imageCount };
}
