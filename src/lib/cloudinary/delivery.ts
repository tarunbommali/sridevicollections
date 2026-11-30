export function cloudinaryScaledImage(src: string, width: number) {
  const upload = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/.exec(src);
  return upload ? `${upload[1]}c_scale,w_${width}/f_auto/q_auto/${upload[2]}` : src;
}
