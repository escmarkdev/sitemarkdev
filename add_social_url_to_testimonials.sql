-- Add an optional public social profile link to each testimonial.
-- Safe to run on databases where the testimonials table already exists.
ALTER TABLE public.testimonials
ADD COLUMN IF NOT EXISTS social_url text;
