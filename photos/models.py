"""The intended tables. Notes only, see the package docstring.

    class Photo(models.Model):
        original    = ImageField      # JPEG without metadata, random name
        thumbnail   = ImageField      # WebP, can be rebuilt from the original
        occasion    = CharField       # church, bus, toast, dine, party, night
                                      # or 'other' when no time is known
        taken_at    = DateTimeField   # from EXIF, else the upload time
        uploaded_at = DateTimeField
        visit       = CharField       # random id of the browser that sent it,
                                      # so that it can remove its own photo
        is_hidden   = BooleanField    # hidden by a host, the file is kept

    def occasion_for(taken_at):
        # the last programme item that had started at taken_at,
        # 'church' before the first one on the wedding day,
        # 'other' on any other day (after 05.00 the day after)

    def add_photo(file, visit, occasion=None):
        # require has_code(request) and an open upload phase
        # taken_at = read_exif_time(file)          before cleaning!
        # original = normalize_original(file); thumbnail = process_image(original)
        # store both, then save the row; on failure remove the stored files
        # record('photos.added') in the same transaction
"""
