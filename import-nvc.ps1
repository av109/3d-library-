param([Parameter(Mandatory)][string]$Path)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$z=[IO.Compression.ZipFile]::OpenRead($Path)
function ReadEntry($n){
 $r=[IO.StreamReader]::new($z.GetEntry($n).Open())
 try {$r.ReadToEnd()} finally {$r.Dispose()}
}
$dest=New-Item -ItemType Directory -Force public/nvc
try {
 [xml]$opf=ReadEntry 'content.opf'
 [xml]$toc=ReadEntry 'toc.ncx'
 $map=@{}
 foreach($i in $opf.package.manifest.item){$map[$i.id]=$i.href}
 $titles=@{}
 foreach($point in $toc.ncx.navMap.navPoint){$titles[$point.content.src.Split('#')[0]]=$point.navLabel.InnerText}
 foreach($entry in $z.Entries){
  if($entry.FullName -match '^(cover|images/[0-9]+)\.jpeg$'){
   [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,(Join-Path $dest $entry.Name),$true)
  }
 }
 $blocks=foreach($item in $opf.package.spine.itemref){
  $file=$map[$item.idref]
  if($file -eq 'titlepage.xhtml'){continue}
  if($titles[$file]){@{kind='chapter';text=$titles[$file]}}
  [xml]$doc=ReadEntry $file
  # Preserve inline list introductions that precede nested lists.
  foreach($li in $doc.html.body.SelectNodes(".//*[local-name()='li' and (*[local-name()='ul' or local-name()='ol' or local-name()='p'])]")){
   $para=$null
   foreach($child in @($li.ChildNodes)){
    if($child.LocalName -in 'ul','ol','p','div'){$para=$null;continue}
    if(!$para){
     $para=$doc.CreateElement('p',$li.NamespaceURI)
     [void]$li.InsertBefore($para,$child)
    }
    [void]$para.AppendChild($child)
   }
  }
  foreach($el in $doc.html.body.SelectNodes(".//*[local-name()='img' or local-name()='h1' or local-name()='p' or ((local-name()='li' or local-name()='div' or local-name()='td' or local-name()='th') and not(.//*[local-name()='p' or local-name()='div' or local-name()='li']))]")){
   if($el.LocalName -eq 'img'){
    if($el.src -match '/([0-9]+\.jpeg)$'){@{kind='image';text=$Matches[1];alt=$el.alt}}
   }else{
    $text=($el.InnerText -replace '\s+',' ').Trim()
    if($text){
     if($el.ParentNode.LocalName -eq 'li' -or $el.LocalName -eq 'li'){$text="• $text"}
     @{kind=$el.LocalName;text=$text}
    }
   }
  }
 }
 ConvertTo-Json -InputObject $blocks -Depth 4 -Compress | Set-Content (Join-Path $dest 'book.json') -Encoding utf8
 $blocks | Group-Object kind | Select-Object Name,Count
}finally{$z.Dispose()}

