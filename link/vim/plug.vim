" ----------------------------------------------------------------------------
"  Plug
" ----------------------------------------------------------------------------

" Basic Usage:
" :PlugInstall, :PlugUpdate, :PlugClean, :PlugStatus

" Install vim-plug if we don't already have it
if empty(glob('~/.vim/autoload/plug.vim'))
  silent !curl -fLo ~/.vim/autoload/plug.vim --create-dirs
      \ https://raw.githubusercontent.com/junegunn/vim-plug/master/plug.vim
    autocmd VimEnter * PlugInstall --sync | source $MYVIMRC
endif

" Indentation indictates dependency to plugin above
call plug#begin('~/.vim/plugged')
Plug 'preservim/nerdtree', {'on': 'NERDTreeToggle'}              " File tree explorer
  Plug 'Xuyuanp/nerdtree-git-plugin', {'on': 'NERDTreeToggle'}   " with Git status flags
  Plug 'tiagofumo/vim-nerdtree-syntax-highlight'                 " with syntax
Plug 'preservim/nerdcommenter'                                   " Easier commenting
Plug 'itchyny/lightline.vim'                                     " Vim Statusline
Plug 'tpope/vim-fugitive'                                        " Git from within Vim
Plug 'airblade/vim-gitgutter'                                    " Git status on lines
Plug 'junegunn/fzf', { 'do': { -> fzf#install() } }              " Fuzzy searching
Plug 'junegunn/fzf.vim'                                          " FZF vim wrapper
Plug 'ntpeters/vim-better-whitespace'                            " Handle trailing whitespaces
Plug 'tpope/vim-sleuth'                                          " Auto adjust `shiftwidth` and `expandtab`
Plug 'jasonwhite/vim-whitenight'                                 " Colorscheme
Plug 'rebelot/kanagawa.nvim'                                     " Colorscheme (nvim)
Plug 'tpope/vim-obsession'                                       " Continuously updated session files
Plug 'iamcco/markdown-preview.nvim', { 'do': { -> mkdp#util#install() } } " Preview markdown files
Plug 'tpope/vim-surround'                                        " Quoting/parenthesizing made simple
Plug 'tpope/vim-repeat'                                          " Remap . in way that plugins can tap into
Plug 'ryanoasis/vim-devicons'                                    " File type icons
" On the Mac, Herdr.app's herdr-nvim mod runs its own copy of this plugin
if has('nvim') && !has('mac')
  Plug 'ChmaraX/herdr-nvim'                                      " Send code comments to herdr agents
endif
call plug#end()
