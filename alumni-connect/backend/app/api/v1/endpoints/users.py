from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.common import ApiResponse, PaginatedResponse
from app.schemas.user import UserResponse, UserUpdate

router = APIRouter()


@router.get("/me", response_model=ApiResponse[UserResponse])
async def get_current_user_profile(current_user: User = Depends(get_current_user)):
    return ApiResponse(
        data=UserResponse(
            id=current_user.id,
            email=current_user.email,
            first_name=current_user.first_name,
            last_name=current_user.last_name,
            graduation_year=current_user.graduation_year,
            major=current_user.major,
            bio=current_user.bio,
            profile_picture_url=current_user.profile_picture_url,
            linkedin_url=current_user.linkedin_url,
            current_company=current_user.current_company,
            current_position=current_user.current_position,
            location=current_user.location,
            role=current_user.role.name,
            is_active=current_user.is_active,
            is_verified=current_user.is_verified,
            created_at=current_user.created_at,
            updated_at=current_user.updated_at,
        ),
        message="Profile retrieved successfully",
    )


@router.patch("/me", response_model=ApiResponse[UserResponse])
async def update_current_user_profile(
    user_data: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    update_data = user_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(current_user, field, value)

    await db.flush()
    await db.refresh(current_user)

    return ApiResponse(
        data=UserResponse(
            id=current_user.id,
            email=current_user.email,
            first_name=current_user.first_name,
            last_name=current_user.last_name,
            graduation_year=current_user.graduation_year,
            major=current_user.major,
            bio=current_user.bio,
            profile_picture_url=current_user.profile_picture_url,
            linkedin_url=current_user.linkedin_url,
            current_company=current_user.current_company,
            current_position=current_user.current_position,
            location=current_user.location,
            role=current_user.role.name,
            is_active=current_user.is_active,
            is_verified=current_user.is_verified,
            created_at=current_user.created_at,
            updated_at=current_user.updated_at,
        ),
        message="Profile updated successfully",
    )


@router.get("", response_model=ApiResponse[PaginatedResponse[UserResponse]])
async def list_users(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    graduation_year: int | None = None,
    major: str | None = None,
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(User).where(User.is_active == True)

    if graduation_year:
        query = query.where(User.graduation_year == graduation_year)
    if major:
        query = query.where(User.major.ilike(f"%{major}%"))
    if search:
        query = query.where(
            (User.first_name.ilike(f"%{search}%"))
            | (User.last_name.ilike(f"%{search}%"))
            | (User.email.ilike(f"%{search}%"))
        )

    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0

    query = query.offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    users = result.scalars().all()

    user_responses = []
    for user in users:
        await db.refresh(user, ["role"])
        user_responses.append(
            UserResponse(
                id=user.id,
                email=user.email,
                first_name=user.first_name,
                last_name=user.last_name,
                graduation_year=user.graduation_year,
                major=user.major,
                bio=user.bio,
                profile_picture_url=user.profile_picture_url,
                linkedin_url=user.linkedin_url,
                current_company=user.current_company,
                current_position=user.current_position,
                location=user.location,
                role=user.role.name,
                is_active=user.is_active,
                is_verified=user.is_verified,
                created_at=user.created_at,
                updated_at=user.updated_at,
            )
        )

    return ApiResponse(
        data=PaginatedResponse(
            items=user_responses,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=(total + page_size - 1) // page_size,
        ),
        message="Users retrieved successfully",
    )


@router.get("/{user_id}", response_model=ApiResponse[UserResponse])
async def get_user(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(User).where(User.id == user_id, User.is_active == True))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    await db.refresh(user, ["role"])

    return ApiResponse(
        data=UserResponse(
            id=user.id,
            email=user.email,
            first_name=user.first_name,
            last_name=user.last_name,
            graduation_year=user.graduation_year,
            major=user.major,
            bio=user.bio,
            profile_picture_url=user.profile_picture_url,
            linkedin_url=user.linkedin_url,
            current_company=user.current_company,
            current_position=user.current_position,
            location=user.location,
            role=user.role.name,
            is_active=user.is_active,
            is_verified=user.is_verified,
            created_at=user.created_at,
            updated_at=user.updated_at,
        ),
        message="User retrieved successfully",
    )
